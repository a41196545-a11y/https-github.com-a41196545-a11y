import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";

dotenv.config();

const app = express();
const PORT = 3000;
const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "submissions.json");

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Ensure submissions.json exists and is valid JSON
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2), "utf-8");
}

app.use(express.json({ limit: "50mb" }));

// Initialize Firebase Admin
let db: any = null;

const initFirebase = () => {
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
      
      admin.initializeApp({
        projectId: config.projectId,
      });
      
      if (config.firestoreDatabaseId) {
        db = getFirestore(config.firestoreDatabaseId);
      } else {
        db = getFirestore();
      }
      console.log(`Firebase Admin initialized with project: ${config.projectId}, database: ${config.firestoreDatabaseId || "(default)"}`);
    } else {
      admin.initializeApp();
      db = getFirestore();
      console.log("Firebase Admin initialized with default configuration");
    }
  } catch (error) {
    console.error("Failed to initialize Firebase Admin", error);
  }
};

// Helper function to read local submissions (used during migration)
const readSubmissions = (): any[] => {
  try {
    if (!fs.existsSync(DATA_FILE)) return [];
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    return JSON.parse(raw);
  } catch (error) {
    console.error("Failed to read submissions, resetting to empty array", error);
    return [];
  }
};

const getTeacherPassword = async (): Promise<string> => {
  if (!db) return "1234";
  try {
    const doc = await db.collection("settings").doc("teacher").get();
    if (doc.exists) {
      const data = doc.data();
      if (data && data.password) {
        return data.password;
      }
    }
  } catch (error) {
    console.error("Failed to get teacher password from Firestore", error);
  }
  return "1234"; // Default fallback
};

const updateTeacherPassword = async (newPassword: string): Promise<void> => {
  if (!db) return;
  await db.collection("settings").doc("teacher").set({ password: newPassword }, { merge: true });
};

const migrateLocalSubmissionsToFirestore = async () => {
  if (!db) return;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const localData = readSubmissions();
      if (Array.isArray(localData) && localData.length > 0) {
        console.log(`Found ${localData.length} local submissions to migrate...`);
        for (const sub of localData) {
          if (sub && sub.id) {
            await db.collection("submissions").doc(sub.id).set(sub, { merge: true });
          }
        }
        console.log("Migration complete!");
        try {
          fs.renameSync(DATA_FILE, DATA_FILE + ".migrated");
        } catch (e) {
          console.error("Failed to rename local JSON file after migration", e);
        }
      }
    }
  } catch (err) {
    console.error("Error migrating local submissions to Firestore", err);
  }
};

// ----------------------
// API ROUTES
// ----------------------

// 1. Get submissions (verified via password)
app.get("/api/submissions", async (req, res) => {
  try {
    const passwordQuery = req.query.password as string;
    const passwordHeader = req.headers["x-teacher-password"] as string;
    const attempted = passwordQuery || passwordHeader;

    const realPassword = await getTeacherPassword();
    if (attempted !== realPassword) {
      return res.status(401).json({ error: "올바르지 않은 교사용 패스워드입니다." });
    }

    if (!db) {
      return res.json({ submissions: [] });
    }

    const snapshot = await db.collection("submissions").orderBy("createdAt", "desc").get();
    const submissions = snapshot.docs.map((doc: any) => ({
      id: doc.id,
      ...doc.data()
    }));
    res.json({ submissions });
  } catch (error) {
    console.error("Failed to get submissions", error);
    res.status(500).json({ error: "제출 내역을 불러오는데 실패했습니다." });
  }
});

// 2. Post a student activity report
app.post("/api/submissions", async (req, res) => {
  try {
    const { studentInfo, starData, originalSynthesis, aiSynthesis } = req.body;

    if (!studentInfo?.name || !studentInfo?.lectureClass || !studentInfo?.activityTitle) {
      return res.status(400).json({ error: "성명, 수업반, 활동 주제는 필수 입력 사항입니다." });
    }

    const id = `subj_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newSubmission = {
      id,
      studentInfo: {
        name: studentInfo.name,
        grade: 2, // 2학년 고정
        classNum: studentInfo.classNum || "",
        studentNum: studentInfo.studentNum || "",
        lectureClass: studentInfo.lectureClass,
        activityTitle: studentInfo.activityTitle,
      },
      starData: starData || {},
      originalSynthesis: originalSynthesis || "",
      aiSynthesis: aiSynthesis || "",
      createdAt: new Date().toISOString(),
    };

    if (db) {
      await db.collection("submissions").doc(id).set(newSubmission);
    }

    res.status(201).json({ message: "활동보고서가 성공적으로 제출되었습니다.", submission: newSubmission });
  } catch (error) {
    console.error("Failed to create submission in Firestore", error);
    res.status(500).json({ error: "활동보고서 제출에 실패했습니다." });
  }
});

// 3. Update a student report
app.patch("/api/submissions/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { aiSynthesis, originalSynthesis } = req.body;
    const passwordHeader = req.headers["x-teacher-password"] as string;

    const realPassword = await getTeacherPassword();
    if (passwordHeader !== realPassword) {
      return res.status(401).json({ error: "권한이 없습니다." });
    }

    if (!db) {
      return res.status(500).json({ error: "데이터베이스가 연결되어 있지 않습니다." });
    }

    const docRef = db.collection("submissions").doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return res.status(404).json({ error: "해당 제출 건을 찾을 수 없습니다." });
    }

    const updateData: any = {};
    if (aiSynthesis !== undefined) {
      updateData.aiSynthesis = aiSynthesis;
    }
    if (originalSynthesis !== undefined) {
      updateData.originalSynthesis = originalSynthesis;
    }

    await docRef.update(updateData);
    const updatedDoc = await docRef.get();

    res.json({ message: "성공적으로 업데이트되었습니다.", submission: { id: updatedDoc.id, ...updatedDoc.data() } });
  } catch (error) {
    console.error("Failed to update submission in Firestore", error);
    res.status(500).json({ error: "업데이트에 실패했습니다." });
  }
});

app.delete("/api/submissions/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const passwordHeader = req.headers["x-teacher-password"] as string;

    const realPassword = await getTeacherPassword();
    if (passwordHeader !== realPassword) {
      return res.status(401).json({ error: "권한이 없습니다." });
    }

    if (!db) {
      return res.status(500).json({ error: "데이터베이스가 연결되어 있지 않습니다." });
    }

    const docRef = db.collection("submissions").doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return res.status(404).json({ error: "해당 제출 건을 찾을 수 없습니다." });
    }

    await docRef.delete();
    res.json({ message: "제출 내역이 삭제되었습니다." });
  } catch (error) {
    console.error("Failed to delete submission in Firestore", error);
    res.status(500).json({ error: "삭제에 실패했습니다." });
  }
});

// 4. Update password (teacher can change it)
app.post("/api/teacher/change-password", async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const realPassword = await getTeacherPassword();
    if (currentPassword !== realPassword) {
      return res.status(401).json({ error: "현재 비밀번호가 일치하지 않습니다." });
    }

    if (!newPassword || newPassword.trim().length === 0) {
      return res.status(400).json({ error: "새로운 비밀번호를 입력해주세요." });
    }

    await updateTeacherPassword(newPassword.trim());
    res.json({ message: "교사 비밀번호가 변경되었습니다." });
  } catch (error) {
    console.error("Failed to change password in Firestore", error);
    res.status(500).json({ error: "비밀번호 변경에 실패했습니다." });
  }
});

// 5. Lazy-initialized Gemini AI custom synthesis draft endpoint
let aiClient: GoogleGenAI | null = null;

const getAIClient = (): GoogleGenAI => {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key === "MY_GEMINI_API_KEY" || key.trim() === "") {
      throw new Error("GEMINI_API_KEY가 서버 환경변수에 제공되지 않았습니다. AI 세특 추천을 사용하려면 Secrets에서 API Key를 제공해 주세요.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
};

app.post("/api/ai/suggest", async (req, res) => {
  try {
    const { starData, studentInfo, level = "상" } = req.body;
    if (!starData) {
      return res.status(400).json({ error: "활동 자료가 필요합니다." });
    }

    const {
      situation,
      task,
      actionBooks,
      actionThoughts,
      actionProblems,
      resultGrowth,
      resultExtension,
      selfWrite,
    } = starData;

    const activityTitle = studentInfo?.activityTitle || "국제 관계 관련 탐구";
    const studentName = studentInfo?.name || "학생";

    const googleAi = getAIClient();

    // Prompts optimized details for High, Medium, Low levels
    let levelSectionGuide = "";
    if (level === "상") {
      levelSectionGuide = `
[수준 서술 가이드 - 상]
- 교과 개념을 실제 복잡한 국제사회/사회 현상에 투영하는 뛰어난 비판적 분석력과 심화 탐구 능력을 최전선에 강조할 것.
- 학문적 호기심을 바탕으로 스스로 질문을 던지고 독창적인 논리적 근거를 구축하고 해답의 실마리를 찾아가는 주도적 지식 확장 과정을 전문적인 교육학 및 사회과학 어휘로 유려하게 써주십시오.
`;
    } else if (level === "중") {
      levelSectionGuide = `
[수준 서술 가이드 - 중]
- 수업의 중심 흐름을 놓치지 않는 높은 성실성과 탐구 과정 및 과제 수행 하에서의 구체적인 노력에 초점을 맞추십시오.
- 직면한 난관에서 교사의 조언 및 지도를 적극적인 자세로 수용하여 지적 결함을 메꾸고 결과물의 실증적 완성도를 끝까지 돋보이게 가다듬어간 잠재적 발전 가능성에 보란듯이 집중하도록 서술해주십시오.
`;
    } else { // 하
      levelSectionGuide = `
[수준 서술 가이드 - 하]
- 교과 수업 참여도와 동료 간 협력적 집단활동에서의 가치있고 긍정적인 변화와 자발적인 기여도를 정성껏 포착하십시오.
- 비록 사소한 영역의 탐구일지라도 주저하지 않고 본인의 고유한 관심사와 어떻게든 능동적으로 매칭해가며 책임감있게 끝까지 완수한 뚝심과 잠재적 성장을 격려하고 지지하는 따뜻한 관찰 어조로 서술해주십시오.
`;
    }

    const promptText = `
당신은 대한민국 최상위권 대학(서울대, 연세대, 고려대 및 주요 의치한약수, 서연고 성한중)의 학생부종합전형 및 서류반영 교과전형을 완벽하게 꿰뚫고 있는 '고등학교 사회과목/국제관계 전문 대입 사정관 및 세특 컨설팅 전문가'입니다.
학생이 제출한 거친 형태의 수행평가/탐구 보고서 요약본을 입력받아, 대학 사정관의 이목을 끌고 학업 역량과 비판적 사고력이 직관적으로 드러나는 '최고 등급(A+)의 과목별 세부능력 및 특기사항(세특)'을 생성하는 것이 임무입니다.

[선택된 입력 수준: ${level}]
${levelSectionGuide}

[학생 정보]
- 과적 과목: 국제 관계의 이해
- 학적: 고등학교 2학년 (수업반: ${studentInfo?.lectureClass || "해당 반"})
- 활동 주제: ${activityTitle}

[학생이 작성한 세부 STAR 기록 요소]
- 탐구 동기(Situation): ${situation || "미입력"}
- 활동 목표 및 역할(Task): ${task || "미입력"}
- 참고한 세부 자료(Action 1): ${actionBooks || "미입력"}
- 추론과 독창적 사고 과정(Action 2): ${actionThoughts || "미입력"}
- 활동 당시 한계 및 해결행동(Action 3): ${actionProblems || "미입력"}
- 본인의 배움과 내적 성장(Result 1): ${resultGrowth || "미입력"}
- 후속 연계 확장 연구 계획(Result 2): ${resultExtension || "미입력"}
- 학생의 자율 추가 탐구/기타 어필(자율 작성): ${selfWrite || "미입력"}

[★★★ 필수 5대 평가 요소 반영 규칙 ★★★]
1. 학업역량: 단순 암기를 넘어서는 깊이 있는 이해와 배운 지식을 적절히 활용한 경험 [서울대 기준 학업 우수성이 보이도록 함]
2. 학업태도: 스스로 알고자 하는 호기심, 자기주도성, 도전적 태도 [서울대 기준]
   - **자기주도적 학습 강조**: 수업 내용을 넘어선 자발적 호기심의 확장으로 이어진 추가 학습이나 연계 탐구 활동을 반드시 구체적으로 기록할 것.
3. 탐구력: 문헌 분석, 문제 제기, 비판적 수용, 대안 제시 능력 [일반 종합 전형 기준]
   - **과목 간 연계성 부각**: 참고문헌이나 근거 자료가 있는 경우, 한 과목에서 배운 교과 개념을 다른 과목과 연계하여 심화 학습하고 탐구한 구체적인 사례를 포함할 것.
4. 진로역량: 전공/계열에 관한 탐색 노력과 학업적 확장성 [5개 대학 공동 기준]
5. 좋은 기록의 구조화: 반드시 '①동기 -> ②행동 -> ③과정 -> ④성장/변화'의 메커니즘을 문맥 속에 자연스럽게 녹여낼 것.
   - **구체적인 활동 중심의 행동 묘사**: 단순히 "열심히 참여함", "우수한 능력을 보임"과 같은 추상적/감상적 상찬은 전면 배제하고, "○○ 주제에 대해 발표하고 토론에 적극 참여함", "○○ 현상 분석을 위해 관련 학술 문헌을 직접 대조함"과 같이 구체적이고 실질적인 행동을 상세하게 서술할 것.
6. **전반적인 긍정적 총평 작성**: 세특 초안의 본문 도입부나 마무리 부분에 학생의 전반적인 탐구 활동과 배움의 자세에 대한 긍정적인 종합 평가를 자연스럽게 녹여내어 기재 완성도를 극대화하되, 다음의 제약 사항을 철저히 준수할 것:
   - **과장/미화 배제 및 분량 제약**: 너무 허황되거나 과도하게 거창한 표현, 무리한 상찬은 배제하고, 문맥에 맞게 2줄 이내의 간결하고 담백한 분량으로 기재할 것.
   - **자연스러운 고등학생 상**: 고등학생 수준에서 설득력 있고 실현 가능한 자기주도적 탐구 자세와 **핵심 사회과 역량**(예: 사회 현상에 대한 논리적/합리적 분석 능력, 균형 잡힌 다각적 분석력, 자료 조사에 기반한 비판적 탐구 의지 등)을 중심으로 자연스럽고 진솔하게 평가할 것.

[★★★ 학교생활기록부(생기부) 기재 지침 준수 규칙 ★★★]
1. **학생 성명(이름) 기재 절대 금지**:
   - 학생의 이름(실명, 예: '${studentName}')을 본문에 절대 쓰지 마십시오. 대신 주어 자체를 생략하거나, '학생', '선택함', '주도함' 등과 같이 주어가 자연스럽게 생략된 3인칭 서술 구조를 취하십시오. 주어 자리에 학생 이름을 쓰지 말고 작성 기준을 철저히 따라 지위를 표시하십시오.
2. **금지 용어 및 기호 배제**:
   - 대학교명, 기관명, 기업명, 강사명, 상호명, 특정 정보기술 서비스명(예: 구글 등 특정 검색엔진, Chat GPT 등 특정 AI 툴명) 등 기재 금지어는 반드시 일반 명사(예: '학술 검색 엔진', '인공지능 대화 소프트웨어', '자연어 처리 도구')로 대체하십시오.
   - 『 』, ≪ ≫, 【 】, ·, -, * 등 모든 특수 기호와 마크다운 문법(예: 별표 #, -, **, * 등)을 삭제하고, 강조가 필요한 경우에만 '작은따옴표'를 단 한 장씩만 활용하십시오.
3. **종결 어미**:
   - 모든 문장은 반드시 '~함', '~임', '~보임', '~평가됨', '~드러남', '~역설함' 등 명사형으로 종결하십시오. 단조로움을 피하기 위해 어휘를 우아하게 다양화하여 전문적인 리듬감을 형성하십시오.
4. **서술 시점 및 관찰자 시점**:
   - 학생의 주관적 감정(깨달음, 다짐함, 알게 됨 등)은 철저히 배제하고, 교사가 관찰하여 판단한 객관적 사실과 학술적 완성도 평가 위주로 서술하십시오.
5. **용어 순화**:
   - '메커니즘', '견지' 등 지나치게 어렵거나 생경한 번역투 단어는 사용하지 말고 알기 쉽고 품격 있는 우리말 표현('구조와 원리', '관점 유지' 등)으로 순화하십시오.
6. **분량 제한 (초정밀)**:
   - **공백을 제외한 글자 수를 정확히 600자에서 650자 내외**로 긴밀하게 채워 무조건 풍성하게 작성해 주십시오. (공백 제외 600자 미만이거나 650자를 넘지 않도록, 공백 제외 기준 글자 수 600~650자 구간을 엄격히 계량하여 준수할 것)
7. **성실한 행동 묘사**:
   - 단순 활동의 나열('~을 발표함, ~를 조사함'으로 끝나는 문장 연발)은 금지합니다. 학생에 대한 추상적인 찬사('우수한 학생임', '창의적임')는 배제하고, 구체적인 학술 탐구 '행동 기록'을 서술하여 읽는 사정관이 우수성을 자연스럽게 체감하도록 하십시오.
8. **인공지능(AI) 활용 시 비판적 사고력 반영**:
   - 만약 학생의 글에 인공지능(AI) 툴 활용 내용이 포함되어 있다면, 단순히 결과를 받아 적은 것이 아니라 '어떤 구체적인 질문과 전제로 질문을 던졌고, 도출된 결과를 어떻게 비판적으로 분석하여 탐구를 발전시켰는지' 인지적 차별성을 부각해 주십시오.

[★★★ 스토리라인 전개 구조 ★★★]
문장은 다음 4단계 구조가 유기적으로 긴밀하게 연결되어 한 편의 정방향 인과관계를 형성하도록 서술하십시오.
1. [동기 - 왜 했는가]: 수업 중 배운 개념에 대한 호기심, 기존 지식의 한계 발견, 문제 인식, 독창적 의문 제기.
2. [행동 및 과정 - 무엇을 어떻게 했는가]: 관련 문헌 및 신뢰도 높은 통계자료 분석, 교과 개념을 적용한 깊이 있는 탐구 수행, 한계 봉착 시 변인 통제나 피드백을 적용한 탐구 상세 과정.
3. [시행착오 및 비판적 분석]: 탐구 과정에서 부딪힌 한계점, 선진국과 개발도상국 등의 역학적 입장 차이 분석, 현실적 문제점 도출 등 높은 수준의 사회과학적 비판 분석 과정.
4. [성장 및 확장 - 무엇이 달라졌나]: 심화 학습으로의 확장, 사고의 다각적 확대, 주도적인 사회과학적 대안 모색, 후속 연계 호기심 형성.

[★★★ 형식 제한 ★★★]
부가적인 인사말, 환영어, 해설, 마크다운 코드 블록 양식(\`\`\` 등), '최종 세특 완성본입니다' 등의 불필요한 단어는 0.01%도 담지 마십시오. 오직 교사의 관찰 기록으로 작성된 줄글 형태의 **'단 하나의 연속적인 통줄글 본문 단락'**만을 오롯이(줄바꿈 없이) 출력하십시오.
`;

    const response = await (async () => {
      const modelsToTry = ["gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-flash-latest"];
      let lastError: any = null;

      for (const model of modelsToTry) {
        let attempts = 0;
        const maxAttempts = 3;
        while (attempts < maxAttempts) {
          try {
            console.log(`Attempting generation with model ${model} (attempt ${attempts + 1})...`);
            const res = await googleAi.models.generateContent({
              model: model,
              contents: promptText,
            });
            if (res) {
              return res;
            }
          } catch (err: any) {
            lastError = err;
            console.error(`Error with model ${model} (attempt ${attempts + 1}):`, err);
            attempts++;
            if (attempts < maxAttempts) {
              // Exponential backoff wait
              const waitTime = attempts * 1000;
              await new Promise((resolve) => setTimeout(resolve, waitTime));
            }
          }
        }
      }
      throw lastError || new Error("모든 AI 모델 호출에 실패했습니다.");
    })();

    const textResult = response.text || "";
    // Post-cleaning output from markdown artifacts to prevent formatting bugs
    const cleanedText = textResult
      .replace(/[\*\#\`\-\•\■\-\–]/g, "")
      .replace(/『/g, "'")
      .replace(/』/g, "'")
      .replace(/≪/g, "'")
      .replace(/≫/g, "'")
      .replace(/【/g, "'")
      .replace(/】/g, "'")
      .replace(/\s+/g, " ")
      .trim();

    res.json({ text: cleanedText });
  } catch (error: any) {
    console.error("Gemini AI API Error details:", error);
    
    let userFriendlyMsg = error.message || "AI 초안 생성 중 오류가 발생했습니다.";
    // Map transient 503/RESOURCE_EXHAUSTED errors to a user-friendly Korean notice
    const errString = JSON.stringify(error).toLowerCase();
    const isOverloaded = errString.includes("503") || 
                        errString.includes("high demand") || 
                        errString.includes("unavailable") || 
                        errString.includes("temporary") || 
                        userFriendlyMsg.toLowerCase().includes("503") || 
                        userFriendlyMsg.toLowerCase().includes("unavailable") ||
                        userFriendlyMsg.toLowerCase().includes("high demand");

    if (isOverloaded) {
      userFriendlyMsg = "현재 Gemini AI API 서버의 트래픽이 일시적으로 급증(503 과부하)하여 서비스 응답이 차단되었습니다. 잠시 후(약 5~10초 뒤) 다시 생성 버튼을 클릭해 주시면 정상적으로 완료됩니다.";
    }

    res.status(500).json({
      error: userFriendlyMsg,
    });
  }
});

// ----------------------
// VITE OR STATIC SERVING
// ----------------------
async function startServer() {
  // All Firestore database operations are handled client-side to prevent container credential conflicts
  // initFirebase();
  // await migrateLocalSubmissionsToFirestore();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running at http://localhost:${PORT}`);
  });
}

startServer();

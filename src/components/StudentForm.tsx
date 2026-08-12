import React, { useState, useEffect } from "react";
import { StarData, StudentInfo } from "../types";
import { BookOpen, FileText, Lightbulb, AlertTriangle, Sparkles, Send, CheckCircle, HelpCircle, ChevronDown, ChevronUp } from "lucide-react";
import { db, doc, getDoc } from "../lib/firebase";

interface StudentFormProps {
  onSubmit: (studentInfo: StudentInfo, starData: StarData, originalSynthesis: string, aiSynthesis: string) => Promise<void>;
  isSubmitting: boolean;
}

export default function StudentForm({ onSubmit, isSubmitting }: StudentFormProps) {
  const [studentInfo, setStudentInfo] = useState<StudentInfo>({
    name: "",
    grade: 2,
    classNum: "",
    studentNum: "",
    lectureClass: "",
    activityTitle: "",
  });

  const [starData, setStarData] = useState<StarData>({
    situation: "",
    task: "",
    actionBooks: "",
    actionThoughts: "",
    actionProblems: "",
    resultGrowth: "",
    resultExtension: "",
    selfWrite: "",
  });

  const [isCheckingExisting, setIsCheckingExisting] = useState(false);
  const [hasExistingSubmission, setHasExistingSubmission] = useState(false);
  const [loadedSubmissionId, setLoadedSubmissionId] = useState<string | null>(null);

  // Collapse/Expand state for guides
  const [showGuide, setShowGuide] = useState<Record<string, boolean>>({
    situation: false,
    task: false,
    actionBooks: false,
    actionThoughts: false,
    actionProblems: false,
    resultGrowth: false,
    resultExtension: false,
    selfWrite: false,
  });

  // Examples: International Relations (Default)
  const examples = {
    situation: {
      title: "국제 관계의 이해 사례",
      text: "우크라이나-러시아 전쟁 기사를 보며 현대 국제 정세 속에서 유엔 안전보장이사회의 상임이사국 거부권(Veto) 제도가 주권 국가 간의 군사적 갈등을 실질적으로 예방하거나 중재하는 데 있어 심각한 한계가 있다는 의구심이 생김. 이에 따라 '안보리 거부권의 남용과 다자주의 체제의 변동성'을 심층 탐구 주제로 선정하게 됨."
    },
    task: {
      title: "국제 관계의 이해 사례",
      text: "강대국의 패권 중심적 대결 구도가 심화되는 현실주의 질서 속에서, 신뢰성 높은 통계 분석을 통해 거부권 행사 현황 및 그에 따른 결의안 무산 피해를 파악하고, 미래 지향적인 중견국 연대 외교 정책 방안 및 대안적 다자 안보체제(UN 총회 강화 등)의 실현 가능성을 고찰하는 발표를 준비하는 것을 구체적 과제로 정함."
    },
    actionBooks: {
      title: "국제 관계의 이해 사례",
      text: "존 미어샤이머의 『강대국 국제정치의 비극』을 읽고 신현실주의 패권 안보관을 고찰하였으며, 스톡홀름 국제평화연구소(SIPRI)의 국가별 무기 거래 연감 및 국력 수치 분석 통계, UN 총회 결의안 정량 자료 등을 종합 수집하여 분석 자료로 삼음."
    },
    actionThoughts: {
      title: "국제 관계의 이해 사례",
      text: "안보리 의사결정의 교착 상태가 심화된 것은 미·중 갈등 및 미·러 대립의 경제적/군사적 역기능 때문이라는 판단을 내림. 특히 국가 간 경제적 상호의존성(소위 자유주의적 주장)이 평화를 정착시킬 수 있는가에 대해 의구심을 느끼며 상호의존 가설이 안보 문제에 직면했을 때 어떻게 차단되는지를 지정학적 위기 계수를 통해 정량화시켜 분석해야겠다는 독창적인 탐구 기준을 수립함."
    },
    actionProblems: {
      title: "국제 관계의 이해 사례",
      text: "공개된 국제정치 문서들 대부분이 영문 학술 논문 및 각국의 상반된 외교적 주장으로 쓰여 있어 중립적인 거부권 행사 인과율을 계량화하기가 곤란하였음. 이를 위해 거부권이 선언된 직후 양국 간의 교역 거래액 및 수입 제재 조치의 성문화 데이터를 연달아 매칭하는 대안적 독립 분석 모델을 개발하여 객관적 분석을 이루어냄."
    },
    resultGrowth: {
      title: "국제 관계의 이해 사례",
      text: "국가 간의 평화는 단순 인도주의가 아니라 철저하게 자심의 전략과 복합적인 국가 주권, 외교적 지렛대의 역학 속에 결정됨을 체득함. 국제기구가 만능이 아니며, 국가 안전 보장과 번영을 위해서는 국력 확보 못지않게 능동적인 다자 협력 외교 네트워크 및 비평화적 수단 통제가 중요함을 절감하며 정치외교학자로서 필수적인 비판적 정세 분석 능력을 기르게 됨."
    },
    resultExtension: {
      title: "국제 관계의 이해 사례",
      text: "안보리 무력화를 계기로 최근 급부상하고 있는 '경제적 자원 민족주의와 기술 동맹 패권 경쟁'에 있어 반도체·핵심 광물 공급망에 대응해야 하는 한국 외교 안보의 다단계 위기관리 시나리오를 추가로 연구하고 싶어짐."
    },
    selfWrite: {
      title: "자율 작성 참고 사례",
      text: "상기 탐구 과정 외에 추가적으로 학급 내 토론 소모임에서 '강대국의 대리전과 동맹의 딜레마'를 주제로 20분 발표를 자원하여 진행함. 수업 시간에 발표하지 못한 미해결 쟁점을 학우들과 공유하면서 국제관계 현실을 다차원적으로 평가하는 태도를 기름."
    }
  };

  const toggleGuide = (field: string) => {
    setShowGuide(prev => ({ ...prev, [field]: !prev[field] }));
  };

  const handleInputChange = (field: keyof StarData, value: string) => {
    setStarData(prev => ({ ...prev, [field]: value }));
  };

  const handleInfoChange = (field: keyof StudentInfo, value: any) => {
    let finalValue = value;
    if (field === "lectureClass" && typeof value === "string") {
      finalValue = value.toUpperCase();
    }
    setStudentInfo(prev => ({ ...prev, [field]: finalValue }));
  };

  useEffect(() => {
    const checkAndLoadSubmission = async () => {
      const name = (studentInfo.name || "").trim();
      const classNum = (studentInfo.classNum || "").trim();
      const studentNum = (studentInfo.studentNum || "").trim();
      const lectureClass = (studentInfo.lectureClass || "").trim();

      if (!name || !classNum || !studentNum || !lectureClass) {
        setHasExistingSubmission(false);
        setLoadedSubmissionId(null);
        return;
      }

      try {
        setIsCheckingExisting(true);
        const docId = `subj_2_${lectureClass}_${classNum}_${studentNum}_name_${name}`.replace(/\s+/g, "_");
        const docRef = doc(db, "submissions", docId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data && data.starData) {
            setStarData({
              situation: data.starData.situation || "",
              task: data.starData.task || "",
              actionBooks: data.starData.actionBooks || "",
              actionThoughts: data.starData.actionThoughts || "",
              actionProblems: data.starData.actionProblems || "",
              resultGrowth: data.starData.resultGrowth || "",
              resultExtension: data.starData.resultExtension || "",
              selfWrite: data.starData.selfWrite || "",
            });
            if (data.studentInfo?.activityTitle) {
              setStudentInfo(prev => ({ ...prev, activityTitle: data.studentInfo.activityTitle }));
            }
            setHasExistingSubmission(true);
            setLoadedSubmissionId(docId);
          }
        } else {
          setHasExistingSubmission(false);
          setLoadedSubmissionId(null);
        }
      } catch (error) {
        console.error("Error loading existing submission:", error);
      } finally {
        setIsCheckingExisting(false);
      }
    };

    const delayDebounceFn = setTimeout(() => {
      checkAndLoadSubmission();
    }, 600);

    return () => clearTimeout(delayDebounceFn);
  }, [studentInfo.name, studentInfo.classNum, studentInfo.studentNum, studentInfo.lectureClass]);

  const handleResetFormContent = () => {
    if (window.confirm("정말로 작성 중인 보고서 내용을 모두 초기화하시겠습니까? 학적 정보는 유지됩니다.")) {
      setStarData({
        situation: "",
        task: "",
        actionBooks: "",
        actionThoughts: "",
        actionProblems: "",
        resultGrowth: "",
        resultExtension: "",
        selfWrite: "",
      });
      setStudentInfo(prev => ({ ...prev, activityTitle: "" }));
      setHasExistingSubmission(false);
      setLoadedSubmissionId(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentInfo.name || !studentInfo.classNum || !studentInfo.studentNum || !studentInfo.lectureClass || !studentInfo.activityTitle) {
      alert("학적 정보(성명, 수업반, 반, 번호)와 활동 주제를 모두 채워야 보고서를 제출할 수 있습니다.");
      return;
    }
    
    onSubmit(studentInfo, starData, "", "");
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8" id="student-report-form">
      {/* 1. Student identity Section */}
      <div className="bg-amber-50/50 border border-amber-200/60 p-6 rounded-2xl shadow-sm">
        <h2 className="text-lg font-semibold text-amber-900 mb-4 flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-amber-600" />
          학생 정보 입력 (학적)
        </h2>
        
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-semibold text-amber-800 mb-1">학년 <span className="text-red-500">*</span></label>
            <input
              type="text"
              readOnly
              value="2학년"
              className="w-full bg-amber-100/50 border border-amber-200 px-3 py-2 rounded-xl text-amber-900/70 font-semibold text-sm cursor-not-allowed"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-amber-800 mb-1">수업반 <span className="text-red-500">*</span></label>
            <input
              type="text"
              required
              placeholder="예: A~D"
              value={studentInfo.lectureClass || ""}
              onChange={(e) => handleInfoChange("lectureClass", e.target.value)}
              className="w-full bg-white border border-amber-200 focus:outline-none focus:border-amber-500 px-3 py-2 rounded-xl text-amber-950 font-medium text-sm transition-all shadow-inner"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-amber-800 mb-1">반 <span className="text-red-500">*</span></label>
            <input
              type="text"
              required
              placeholder="예: 3"
              value={studentInfo.classNum}
              onChange={(e) => handleInfoChange("classNum", e.target.value)}
              className="w-full bg-white border border-amber-200 focus:outline-none focus:border-amber-500 px-3 py-2 rounded-xl text-amber-950 font-medium text-sm transition-all shadow-inner"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-amber-800 mb-1">번호 <span className="text-red-500">*</span></label>
            <input
              type="text"
              required
              placeholder="예: 17"
              value={studentInfo.studentNum}
              onChange={(e) => handleInfoChange("studentNum", e.target.value)}
              className="w-full bg-white border border-amber-200 focus:outline-none focus:border-amber-500 px-3 py-2 rounded-xl text-amber-950 font-medium text-sm transition-all shadow-inner"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-amber-800 mb-1">성명 <span className="text-red-500">*</span></label>
            <input
              type="text"
              required
              placeholder="예: 혜인이"
              value={studentInfo.name}
              onChange={(e) => handleInfoChange("name", e.target.value)}
              className="w-full bg-white border border-amber-200 focus:outline-none focus:border-amber-500 px-3 py-2 rounded-xl text-amber-950 font-semibold text-sm transition-all shadow-inner"
            />
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-xs font-semibold text-amber-800 mb-1">활동 주제 <span className="text-red-500">*</span></label>
          <input
            type="text"
            required
            placeholder="예: 안보리 거부권의 남용과 다자주의 체제의 변동성 탐구"
            value={studentInfo.activityTitle || ""}
            onChange={(e) => handleInfoChange("activityTitle", e.target.value)}
            className="w-full bg-white border border-amber-200 focus:outline-none focus:border-amber-500 px-4 py-2.5 rounded-xl text-amber-950 font-semibold text-sm transition-all shadow-inner"
          />
        </div>
        <p className="text-[11px] text-amber-700/80 mt-2 font-mono">
          ※ 실제 선생님이 배부한 서식에 맞춘 양식입니다. 세특 수합용 기초자료이므로 오기입이 없도록 각별히 유의해 주세요.
        </p>

        {isCheckingExisting && (
          <div className="mt-4 bg-amber-50/70 border border-amber-200/50 p-4 rounded-xl text-xs text-amber-800 flex items-center gap-2 animate-pulse">
            <svg className="animate-spin h-4 w-4 text-amber-600" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span>이전 작성 내역이 있는지 데이터베이스를 조회 중입니다...</span>
          </div>
        )}

        {!isCheckingExisting && hasExistingSubmission && (
          <div className="mt-4 bg-emerald-50 border border-emerald-200 p-4 rounded-xl text-xs text-emerald-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in shadow-sm">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-emerald-600 shrink-0 animate-bounce" />
              <div>
                <p className="font-extrabold text-emerald-900 text-sm">✨ 기존 작성한 보고서가 검색되어 자동으로 불러왔습니다!</p>
                <p className="text-emerald-700 text-[11px] mt-0.5 font-medium">내용을 자유롭게 수정하여 다시 제출하시면, 기존 보고서에 즉시 덮어씌워져 수정 업로드됩니다.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResetFormContent}
              className="bg-white hover:bg-red-50 text-red-600 hover:text-red-700 border border-red-200 px-3 py-1.5 rounded-lg text-[11px] font-bold transition whitespace-nowrap self-end sm:self-center"
            >
              내용 전체 초기화
            </button>
          </div>
        )}
      </div>

      {/* 2. STAR QUESTIONS */}
      <div className="space-y-6">
        <div className="border-b border-gray-100 pb-3">
          <h3 className="text-xl font-bold text-gray-800">STAR 기법 기반 탐구보고서 세부 항목</h3>
          <p className="text-xs text-gray-500 mt-1">질문별로 입력 한도 없이 꼼꼼하게 자신의 활동을 자유롭게 기입해 주세요.</p>
        </div>

        {/* ----------------- S (SITUATION) ----------------- */}
        <div className="group bg-white border border-gray-200 rounded-2xl p-6 shadow-sm transition-all hover:border-gray-350 focus-within:ring-2 focus-within:ring-blue-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <span className="flex items-center justify-center bg-sky-50 text-sky-700 font-bold px-3 py-1 rounded-full text-sm border border-sky-200 font-mono">
                S - Situation
              </span>
              <h4 className="font-bold text-gray-800">탐구(활동) 동기</h4>
            </div>
            
            <button
              type="button"
              onClick={() => toggleGuide("situation")}
              className="flex items-center justify-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium bg-blue-50 px-2.5 py-1 rounded-lg transition-colors border border-blue-100"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              가이드 및 사례 보기
              {showGuide.situation ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
          
          <p className="text-xs text-gray-600 mb-3 leading-relaxed">이 구체적인 주제나 활동을 선정하게 된 동기와 계기를 본인의 당시 호기심, 배경 상황(수업 시간 배움, 사회적 이슈 등)과 연결지어 상세하게 서술하세요.</p>
          
          {showGuide.situation && (
            <div className="bg-gray-50 border border-gray-200/80 p-4 rounded-xl mb-3 space-y-3.5 text-xs text-gray-700 leading-relaxed max-h-96 overflow-y-auto">
              <div className="border-l-2 border-emerald-500 pl-2">
                <span className="font-bold text-emerald-800 text-[11px] block">{examples.situation.title}</span>
                <p className="mt-1 text-gray-600 text-[11.5px]">{examples.situation.text}</p>
              </div>
            </div>
          )}

          <textarea
            value={starData.situation}
            onChange={(e) => handleInputChange("situation", e.target.value)}
            placeholder="예시를 참조하여 탐구 주제를 선정한 동기를 솔직하고 분명하게 작성하세요..."
            className="w-full min-h-[120px] bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-800 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all font-sans leading-relaxed"
          />
          <div className="flex justify-end text-[11px] text-gray-400 mt-1 font-mono">
            글자 수: {starData.situation.length}자
          </div>
        </div>

        {/* ----------------- T (TASK) ----------------- */}
        <div className="group bg-white border border-gray-200 rounded-2xl p-6 shadow-sm transition-all hover:border-gray-350 focus-within:ring-2 focus-within:ring-blue-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <span className="flex items-center justify-center bg-violet-50 text-violet-700 font-bold px-3 py-1 rounded-full text-sm border border-violet-200 font-mono">
                T - Task
              </span>
              <h4 className="font-bold text-gray-800">활동 목표 및 나의 역할</h4>
            </div>
            
            <button
              type="button"
              onClick={() => toggleGuide("task")}
              className="flex items-center justify-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium bg-blue-50 px-2.5 py-1 rounded-lg transition-colors border border-blue-100"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              가이드 및 사례 보기
              {showGuide.task ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
          
          <p className="text-xs text-gray-600 mb-3 leading-relaxed">이 탐구를 통해 핵심적으로 알아내거나 증명하고 싶었던 목표가 무엇인지, 그리고 개별 혹은 모둠 활동 중 자신이 맡은 실제 핵심 역할이나 임무를 기술하세요.</p>
          
          {showGuide.task && (
            <div className="bg-gray-50 border border-gray-200/80 p-4 rounded-xl mb-3 space-y-3.5 text-xs text-gray-700 leading-relaxed max-h-96 overflow-y-auto">
              <div className="border-l-2 border-emerald-500 pl-2">
                <span className="font-bold text-emerald-800 text-[11px] block">{examples.task.title}</span>
                <p className="mt-1 text-gray-600 text-[11.5px]">{examples.task.text}</p>
              </div>
            </div>
          )}

          <textarea
            value={starData.task}
            onChange={(e) => handleInputChange("task", e.target.value)}
            placeholder="어떤 과제를 설정하여 탐구를 주도했고 본인의 역할이 무엇이었는지 자세한 목표를 기입하세요..."
            className="w-full min-h-[120px] bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-800 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all font-sans leading-relaxed"
          />
          <div className="flex justify-end text-[11px] text-gray-400 mt-1 font-mono">
            글자 수: {starData.task.length}자
          </div>
        </div>

        {/* ----------------- A (ACTION) - SUB 1: BOOKS/RESOURCES ----------------- */}
        <div className="group bg-white border border-gray-200 rounded-2xl p-6 shadow-sm transition-all hover:border-gray-350 focus-within:ring-2 focus-within:ring-blue-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <span className="flex items-center justify-center bg-emerald-50 text-emerald-700 font-bold px-3 py-1 rounded-full text-xs border border-emerald-200 font-mono">
                A - Action (1)
              </span>
              <h4 className="font-bold text-gray-800">활동 과정: 탐구 참고 자료</h4>
            </div>
            
            <button
              type="button"
              onClick={() => toggleGuide("actionBooks")}
              className="flex items-center justify-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium bg-blue-50 px-2.5 py-1 rounded-lg transition-colors border border-blue-100"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              가이드 및 사례 보기
              {showGuide.actionBooks ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
          
          <p className="text-xs text-gray-600 mb-3 leading-relaxed">활동을 수행하면서 읽은 책(독서 기록), 뉴스 기사, 정기간행물, 논문 제목, 공식 통계지표 등의 원천 자료와 그 바탕이 된 핵심 기재 사실을 기입해 주세요.</p>
          
          {showGuide.actionBooks && (
            <div className="bg-gray-50 border border-gray-200/80 p-4 rounded-xl mb-3 space-y-3.5 text-xs text-gray-700 leading-relaxed max-h-96 overflow-y-auto">
              <div className="border-l-2 border-emerald-500 pl-2">
                <span className="font-bold text-emerald-800 text-[11px] block">{examples.actionBooks.title}</span>
                <p className="mt-1 text-gray-600 text-[11.5px]">{examples.actionBooks.text}</p>
              </div>
            </div>
          )}

          <textarea
            value={starData.actionBooks}
            onChange={(e) => handleInputChange("actionBooks", e.target.value)}
            placeholder="자신의 주장에 학술적 기반을 달아주었던 세부 도서, 뉴스, 논문 등의 근거 명칭을 정성스럽게 서술하세요..."
            className="w-full min-h-[105px] bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-800 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-sans leading-relaxed"
          />
          <div className="flex justify-end text-[11px] text-gray-400 mt-1 font-mono">
            글자 수: {starData.actionBooks.length}자
          </div>
        </div>

        {/* ----------------- A (ACTION) - SUB 2: THOUGHT PROCESS ----------------- */}
        <div className="group bg-white border border-gray-200 rounded-2xl p-6 shadow-sm transition-all hover:border-gray-350 focus-within:ring-2 focus-within:ring-blue-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <span className="flex items-center justify-center bg-emerald-50 text-emerald-700 font-bold px-3 py-1 rounded-full text-xs border border-emerald-200 font-mono">
                A - Action (2)
              </span>
              <h4 className="font-bold text-gray-800">활동 과정: 논리 및 사고 과정</h4>
            </div>
            
            <button
              type="button"
              onClick={() => toggleGuide("actionThoughts")}
              className="flex items-center justify-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium bg-blue-50 px-2.5 py-1 rounded-lg transition-colors border border-blue-100"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              가이드 및 사례 보기
              {showGuide.actionThoughts ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
          
          <p className="text-xs text-gray-600 mb-3 leading-relaxed">자료들을 교차 검증하며 도출한 생각이나 자신만의 논리적 판단을 구체적인 접근법상 수단, 흐름, 독자적 판단과 함께 기술하세요.</p>
          
          {showGuide.actionThoughts && (
            <div className="bg-gray-50 border border-gray-200/80 p-4 rounded-xl mb-3 space-y-3.5 text-xs text-gray-700 leading-relaxed max-h-96 overflow-y-auto">
              <div className="border-l-2 border-emerald-500 pl-2">
                <span className="font-bold text-emerald-800 text-[11px] block">{examples.actionThoughts.title}</span>
                <p className="mt-1 text-gray-600 text-[11.5px]">{examples.actionThoughts.text}</p>
              </div>
            </div>
          )}

          <textarea
            value={starData.actionThoughts}
            onChange={(e) => handleInputChange("actionThoughts", e.target.value)}
            placeholder="비판적인 시각으로 어떠한 판단 및 분석 결론을 내려 보았는지 핵심 계산이나 추론 과정을 기술해주세요..."
            className="w-full min-h-[110px] bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-800 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-sans leading-relaxed"
          />
          <div className="flex justify-end text-[11px] text-gray-400 mt-1 font-mono">
            글자 수: {starData.actionThoughts.length}자
          </div>
        </div>

        {/* ----------------- A (ACTION) - SUB 3: PROBLEMS & SOLUTIONS ----------------- */}
        <div className="group bg-white border border-gray-200 rounded-2xl p-6 shadow-sm transition-all hover:border-gray-350 focus-within:ring-2 focus-within:ring-blue-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <span className="flex items-center justify-center bg-emerald-50 text-emerald-700 font-bold px-3 py-1 rounded-full text-xs border border-emerald-200 font-mono">
                A - Action (3)
              </span>
              <h4 className="font-bold text-gray-800">활동 과정: 난관/고민 및 해결</h4>
            </div>
            
            <button
              type="button"
              onClick={() => toggleGuide("actionProblems")}
              className="flex items-center justify-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium bg-blue-50 px-2.5 py-1 rounded-lg transition-colors border border-blue-100"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              가이드 및 사례 보기
              {showGuide.actionProblems ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
          
          <p className="text-xs text-gray-600 mb-3 leading-relaxed">활동 중 발생한 한계, 의사소통 난관, 복잡다단한 수집 자료 부족 등 구체적 위기 상황과 이를 극복하기 위해 취했던 주도적인 해결 방법을 기입하세요.</p>
          
          {showGuide.actionProblems && (
            <div className="bg-gray-50 border border-gray-200/80 p-4 rounded-xl mb-3 space-y-3.5 text-xs text-gray-700 leading-relaxed max-h-96 overflow-y-auto">
              <div className="border-l-2 border-emerald-500 pl-2">
                <span className="font-bold text-emerald-800 text-[11px] block">{examples.actionProblems.title}</span>
                <p className="mt-1 text-gray-600 text-[11.5px]">{examples.actionProblems.text}</p>
              </div>
            </div>
          )}

          <textarea
            value={starData.actionProblems}
            onChange={(e) => handleInputChange("actionProblems", e.target.value)}
            placeholder="탐구 과정의 장애물을 뛰어넘은 지점을 솔직하게 담으면 생본감이 살아납니다. 어떻게 극복하셨는지 써주세요..."
            className="w-full min-h-[110px] bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-800 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-sans leading-relaxed"
          />
          <div className="flex justify-end text-[11px] text-gray-400 mt-1 font-mono">
            글자 수: {starData.actionProblems.length}자
          </div>
        </div>

        {/* ----------------- R (RESULT) - SUB 1: GROWTH ----------------- */}
        <div className="group bg-white border border-gray-200 rounded-2xl p-6 shadow-sm transition-all hover:border-gray-350 focus-within:ring-2 focus-within:ring-blue-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <span className="flex items-center justify-center bg-rose-50 text-rose-700 font-bold px-3 py-1 rounded-full text-sm border border-rose-200 font-mono">
                R - Result (1)
              </span>
              <h4 className="font-bold text-gray-800">배움과 변화</h4>
            </div>
            
            <button
              type="button"
              onClick={() => toggleGuide("resultGrowth")}
              className="flex items-center justify-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium bg-blue-50 px-2.5 py-1 rounded-lg transition-colors border border-blue-100"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              가이드 및 사례 보기
              {showGuide.resultGrowth ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
          
          <p className="text-xs text-gray-600 mb-3 leading-relaxed">이 복합적인 탐구 활동을 완수한 후, 새롭게 배우거나 이해하게 된 국제학적/학문적 원리가 무엇인지, 그리고 본인의 시각과 태도가 어떻게 변화/성장했는지 서술하세요.</p>
          
          {showGuide.resultGrowth && (
            <div className="bg-gray-50 border border-gray-200/80 p-4 rounded-xl mb-3 space-y-3.5 text-xs text-gray-700 leading-relaxed max-h-96 overflow-y-auto">
              <div className="border-l-2 border-emerald-500 pl-2">
                <span className="font-bold text-emerald-800 text-[11px] block">{examples.resultGrowth.title}</span>
                <p className="mt-1 text-gray-600 text-[11.5px]">{examples.resultGrowth.text}</p>
              </div>
            </div>
          )}

          <textarea
            value={starData.resultGrowth}
            onChange={(e) => handleInputChange("resultGrowth", e.target.value)}
            placeholder="단순 나열을 넘어 행동으로 가져온 지적인 변화나 가치관의 폭넓은 성장을 구체성 있게 기술해줍니다..."
            className="w-full min-h-[120px] bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-800 focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 transition-all font-sans leading-relaxed"
          />
          <div className="flex justify-end text-[11px] text-gray-400 mt-1 font-mono">
            글자 수: {starData.resultGrowth.length}자
          </div>
        </div>

        {/* ----------------- R (RESULT) - SUB 2: EXTENSION ----------------- */}
        <div className="group bg-white border border-gray-200 rounded-2xl p-6 shadow-sm transition-all hover:border-gray-350 focus-within:ring-2 focus-within:ring-blue-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <span className="flex items-center justify-center bg-rose-50 text-rose-700 font-bold px-3 py-1 rounded-full text-sm border border-rose-200 font-mono">
                R - Result (2)
              </span>
              <h4 className="font-bold text-gray-800">확장 후속 연구 계획</h4>
            </div>
            
            <button
              type="button"
              onClick={() => toggleGuide("resultExtension")}
              className="flex items-center justify-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium bg-blue-50 px-2.5 py-1 rounded-lg transition-colors border border-blue-100"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              가이드 및 사례 보기
              {showGuide.resultExtension ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
          
          <p className="text-xs text-gray-600 mb-3 leading-relaxed font-sans">활동이 완전히 마무리된 후, 꼬리를 무는 연쇄적인 궁금증으로 인해 생긴 추가 탐구 계획이나 더 찾아 공부한 독서명 등이 있으면 기입하세요.</p>
          
          {showGuide.resultExtension && (
            <div className="bg-gray-50 border border-gray-200/80 p-4 rounded-xl mb-3 space-y-3.5 text-xs text-gray-700 leading-relaxed max-h-96 overflow-y-auto">
              <div className="border-l-2 border-emerald-500 pl-2">
                <span className="font-bold text-emerald-800 text-[11px] block">{examples.resultExtension.title}</span>
                <p className="mt-1 text-gray-600 text-[11.5px]">{examples.resultExtension.text}</p>
              </div>
            </div>
          )}

          <textarea
            value={starData.resultExtension}
            onChange={(e) => handleInputChange("resultExtension", e.target.value)}
            placeholder="이 호기심이 다음 학과 배움이나 자율 연구로 어떻게 전이되었는지, 또는 계획 중인지 진지한 의지와 융합성을 보여줍니다..."
            className="w-full min-h-[110px] bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-800 focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 transition-all font-sans leading-relaxed"
          />
          <div className="flex justify-end text-[11px] text-gray-400 mt-1 font-mono">
            글자 수: {starData.resultExtension.length}자
          </div>
        </div>

        {/* ----------------- SELF WRITE (자율 작성) ----------------- */}
        <div className="group bg-white border border-gray-200 rounded-2xl p-6 shadow-sm transition-all hover:border-gray-350 focus-within:ring-2 focus-within:ring-blue-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <span className="flex items-center justify-center bg-amber-50 text-amber-700 font-bold px-3 py-1 rounded-full text-sm border border-amber-200 font-mono">
                자율 작성
              </span>
              <h4 className="font-bold text-gray-800">추가 및 자율 탐구 의견</h4>
            </div>
            
            <button
              type="button"
              onClick={() => toggleGuide("selfWrite")}
              className="flex items-center justify-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium bg-blue-50 px-2.5 py-1 rounded-lg transition-colors border border-blue-100"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              가이드 및 사례 보기
              {showGuide.selfWrite ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
          
          <p className="text-xs text-gray-600 mb-3 leading-relaxed font-sans">질문 양식 외에 추가적으로 어필하고 싶은 본인만의 개성 넘치는 탐구 활동, 소모임 연구, 개인적인 학업 노력 등이 다채로운 성장에 기여한 부분이 있다면 자유롭게 작성하세요.</p>
          
          {showGuide.selfWrite && (
            <div className="bg-gray-50 border border-gray-200/80 p-4 rounded-xl mb-3 space-y-3.5 text-xs text-gray-700 leading-relaxed max-h-96 overflow-y-auto">
              <div className="border-l-2 border-emerald-500 pl-2">
                <span className="font-bold text-emerald-800 text-[11px] block">{examples.selfWrite.title}</span>
                <p className="mt-1 text-gray-600 text-[11.5px]">{examples.selfWrite.text}</p>
              </div>
            </div>
          )}

          <textarea
            value={starData.selfWrite || ""}
            onChange={(e) => handleInputChange("selfWrite", e.target.value)}
            placeholder="상기 항목 외에 추가 탐구 주제나 선생님께 참고용으로 전달하고픈 개별적인 세특 아이디어, 자율적 기여 노력 등을 작성형 한도 없이 채울 수 있습니다..."
            className="w-full min-h-[110px] bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-800 focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 transition-all font-sans leading-relaxed"
          />
          <div className="flex justify-end text-[11px] text-gray-400 mt-1 font-mono">
            글자 수: {(starData.selfWrite || "").length}자
          </div>
        </div>
      </div>

      {/* SUBMISSION BUTTON */}
      <div className="flex justify-center pt-6">
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full sm:w-auto bg-amber-600 hover:bg-amber-700 disabled:bg-amber-400 text-white font-bold px-10 py-4 rounded-2xl shadow-lg transition-all transform active:scale-98 flex items-center justify-center gap-3 text-base"
        >
          {isSubmitting ? (
            <>
              <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              제출 정보를 저장소에 올리는 중...
            </>
          ) : (
            <>
              <Send className="w-5 h-5" />
              국제 관계의 이해 활동보고서 최종 제출하기
            </>
          )}
        </button>
      </div>
    </form>
  );
}

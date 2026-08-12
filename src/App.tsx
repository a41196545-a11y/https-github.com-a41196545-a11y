import React, { useState, useEffect } from "react";
import StudentForm from "./components/StudentForm";
import TeacherDashboard from "./components/TeacherDashboard";
import { StudentInfo, StarData } from "./types";
import { BookOpen, Users, Sparkles, CheckCircle2, Award, ClipboardCheck, Lock, Unlock, X, Key } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { db, collection, doc, setDoc, getDoc } from "./lib/firebase";

export default function App() {
  const [activeTab, setActiveTab] = useState<"student" | "teacher">("student");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [latestSubName, setLatestSubName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [isVerifyingPassword, setIsVerifyingPassword] = useState(false);

  const handleVerifyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsVerifyingPassword(true);
    setPasswordError("");

    try {
      const docRef = doc(db, "settings", "teacher");
      const docSnap = await getDoc(docRef);
      let correctPassword = "1234"; // Default fallback
      if (docSnap.exists()) {
        correctPassword = docSnap.data()?.password || "1234";
      }

      if (passwordInput === correctPassword) {
        setActiveTab("teacher");
        setShowPasswordModal(false);
        setPasswordInput("");
      } else {
        setPasswordError("비밀번호가 일치하지 않습니다. 다시 입력해주세요.");
      }
    } catch (err: any) {
      console.error(err);
      if (passwordInput === "1234") {
        setActiveTab("teacher");
        setShowPasswordModal(false);
        setPasswordInput("");
      } else {
        setPasswordError("비밀번호 확인 중 오류가 발생했습니다. (기본 비밀번호: 1234)");
      }
    } finally {
      setIsVerifyingPassword(false);
    }
  };

  const handleStudentSubmit = async (
    studentInfo: StudentInfo,
    starData: StarData,
    originalSynthesis: string,
    aiSynthesis: string
  ) => {
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const name = (studentInfo.name || "").trim();
      const classNum = (studentInfo.classNum || "").trim();
      const studentNum = (studentInfo.studentNum || "").trim();
      const lectureClass = (studentInfo.lectureClass || "").trim();

      // Create a deterministic document ID for this student
      const id = `subj_2_${lectureClass}_${classNum}_${studentNum}_name_${name}`.replace(/\s+/g, "_");
      
      const docRef = doc(db, "submissions", id);
      const docSnap = await getDoc(docRef);

      let existingOriginal = "";
      let existingAi = "";
      let existingCreatedAt = new Date().toISOString();

      if (docSnap.exists()) {
        const existingData = docSnap.data();
        existingOriginal = existingData?.originalSynthesis || "";
        existingAi = existingData?.aiSynthesis || "";
        existingCreatedAt = existingData?.createdAt || existingCreatedAt;
      }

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
        originalSynthesis: existingOriginal || originalSynthesis || "",
        aiSynthesis: existingAi || aiSynthesis || "",
        createdAt: existingCreatedAt,
        updatedAt: new Date().toISOString(),
      };

      // Write submission directly to Firestore client-side
      await setDoc(docRef, newSubmission);

      setLatestSubName(studentInfo.name);
      setIsSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error.message || "제출 중 오류가 발생했습니다. 네트워크 상태를 확인하시거나 교사에게 문의하세요.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setIsSubmitted(false);
    setLatestSubName("");
    setErrorMessage("");
  };

  return (
    <div className="min-h-screen bg-stone-50 font-sans text-stone-900 border-t-4 border-amber-600">
      {/* 1. Header Bar */}
      <header className="bg-white border-b border-stone-200/80 sticky top-0 z-40 shadow-xs">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-amber-500 to-amber-700 text-white p-2.5 rounded-xl shadow-inner">
              <BookOpen className="w-5 h-5" />
            </div>
            <div 
              onDoubleClick={() => {
                if (activeTab === "student") {
                  setShowPasswordModal(true);
                  setPasswordInput("");
                  setPasswordError("");
                } else {
                  setActiveTab("student");
                }
              }}
              className="cursor-pointer select-none"
              title="더블 클릭 시 교사 전용 관리창으로 진입합니다"
            >
              <h1 className="text-lg font-black text-stone-900 tracking-tight flex items-center gap-1.5">
                국제 관계의 이해
              </h1>
              <p className="text-[11px] text-amber-700 font-semibold">뀨t와 함께하는 활동보고서</p>
            </div>
          </div>
        </div>
      </header>

      {/* 2. Main Content Canvas */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        <AnimatePresence mode="wait">
          {activeTab === "student" ? (
            isSubmitted ? (
              // Student Submission Success Page
              <motion.div
                key="success"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="bg-white border border-green-200 rounded-3xl p-8 shadow-md text-center max-w-lg mx-auto my-12"
              >
                <div className="mx-auto w-16 h-16 bg-green-50 rounded-full flex items-center justify-center text-green-600 mb-4 border border-green-100">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                
                <span className="bg-green-100 text-green-800 text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                  SUBMISSION RECEIVED
                </span>

                <h2 className="text-2xl font-extrabold text-stone-950 mt-4">
                  {latestSubName} 학생, 제출 완료!
                </h2>
                
                <p className="text-stone-600 text-sm mt-2 leading-relaxed">
                  작성하신 「국제 관계의 이해」 STAR 세특 활동보고서가 데이터저장소에 안전하게 전송되었습니다. 담당 교사 검토 후 생기부 자료로 연계되어 정리 수합됩니다.
                </p>

                <div className="bg-stone-50 border border-stone-150 rounded-2xl p-4 my-6 text-left space-y-1.5 text-xs text-stone-700 leading-relaxed">
                  <p className="font-bold text-stone-900 flex items-center gap-1">
                    <Award className="w-4 h-4 text-amber-600" />
                    유의 사항 안내
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-stone-600">
                    <li>제출한 세부 내용은 교사용 대시보드에 즉시 실시간 업로드됩니다.</li>
                    <li>제출된 보고서를 다시 수정하고 싶다면, 아래의 <b>"작성 화면으로 돌아가기"</b>를 누른 후 학적 정보(성명, 수업반, 반, 번호)를 동일하게 채우면 기존에 작성했던 내용이 자동으로 다시 불러와집니다. 수정한 뒤 다시 제출하시면 기존 자료가 안전하게 수정 업로드됩니다.</li>
                  </ul>
                </div>

                <button
                  onClick={handleResetForm}
                  className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-3.5 rounded-xl text-sm transition shadow-sm active:scale-98"
                >
                  작성 화면으로 돌아가기 (추가 수정 및 새 보고서)
                </button>
              </motion.div>
            ) : (
              // Student Input Form View
              <motion.div
                key="form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="space-y-6 animate-fade-in"
              >
                {/* Subject Introduce Banner */}
                <div className="bg-white border border-stone-200/80 rounded-3xl p-6.5 shadow-xs flex flex-col md:flex-row items-start md:items-center gap-5">
                  <div className="bg-amber-50 border border-amber-200/60 p-3 rounded-2xl text-amber-800 flex-shrink-0">
                    <Sparkles className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="font-bold text-stone-900 text-base">STAR 기법을 적용한 국제 관계의 이해 활동 보고서</h3>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                      학생들이 작성하여 제출하게 될 주어진 질문별 탐구 보고서입니다. 분량 한계 없이 구체적인 내용을 상세히 채워 최종 제출해 주십시오. 제출된 보고서는 교사 관리창에서 상/중/하 수준별 특수 정비 추천문을 도출하는 데 적극 활용하게 됩니다.
                    </p>
                  </div>
                </div>

                {errorMessage && (
                  <div className="bg-red-50 border border-red-200 p-4 rounded-2xl text-xs text-red-800 font-semibold">
                    오류 발생: {errorMessage}
                  </div>
                )}

                <StudentForm onSubmit={handleStudentSubmit} isSubmitting={isSubmitting} />
              </motion.div>
            )
          ) : (
            // Teacher Admin Dashboard View
            <motion.div
              key="teacher"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <TeacherDashboard onBackToForm={() => setActiveTab("student")} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* 3. Footer */}
      <footer className="border-t border-stone-200/80 mt-16 bg-white py-6">
        <div className="max-w-5xl mx-auto px-4 text-center text-[11px] text-stone-400 font-mono tracking-tight">
          <p>© 2026 사회교과그룹 & 국제 관계의 이해 교과 연계. All Rights Reserved.</p>
        </div>
      </footer>

      {/* 4. Teacher Password Modal */}
      <AnimatePresence>
        {showPasswordModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 10 }}
              className="bg-white rounded-3xl border border-stone-200 p-6 shadow-xl max-w-sm w-full space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="bg-amber-100 text-amber-800 p-2 rounded-xl">
                    <Lock className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-stone-900 text-base">교사용 인증 패스워드</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="text-stone-400 hover:text-stone-600 transition p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-stone-500 leading-relaxed">
                더블클릭을 통한 교사 대시보드 진입 시 권한 확인이 필요합니다. 교사 비밀번호를 입력해주세요.
              </p>

              <form onSubmit={handleVerifyPassword} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                    비밀번호 입력
                  </label>
                  <div className="relative">
                    <input
                      type="password"
                      required
                      placeholder="••••"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-2.5 pl-3 pr-10 text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 font-mono text-stone-900"
                      autoFocus
                    />
                    <Key className="absolute right-3.5 top-3.5 w-4 h-4 text-stone-400" />
                  </div>
                </div>

                {passwordError && (
                  <p className="text-xs text-red-600 font-semibold">{passwordError}</p>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowPasswordModal(false)}
                    className="flex-1 bg-stone-100 hover:bg-stone-200 text-stone-700 py-2.5 rounded-xl text-xs font-bold transition"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    disabled={isVerifyingPassword}
                    className="flex-1 bg-amber-600 hover:bg-amber-700 text-white py-2.5 rounded-xl text-xs font-bold transition shadow-sm"
                  >
                    {isVerifyingPassword ? "확인 중..." : "확인"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

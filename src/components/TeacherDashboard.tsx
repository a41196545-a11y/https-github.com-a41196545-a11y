import React, { useState, useEffect } from "react";
import { Submission, StudentInfo, StarData } from "../types";
import { Search, Download, Trash2, Key, RefreshCw, Layers, Check, Copy, SlidersHorizontal, Lock, Unlock, AlertCircle, HelpCircle, FileSpreadsheet, Sparkles, AlertTriangle, ArrowLeft } from "lucide-react";
import { db, collection, doc, getDoc, getDocs, setDoc, deleteDoc, updateDoc, query, orderBy } from "../lib/firebase";

interface TeacherDashboardProps {
  onBackToForm: () => void;
}

export default function TeacherDashboard({ onBackToForm }: TeacherDashboardProps) {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  
  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGrade, setSelectedGrade] = useState<string>("2"); // 2학년 고정/기본
  const [selectedLectureClass, setSelectedLectureClass] = useState<string>("all"); // 수업반 필터 추가
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"recent" | "studentNum">("recent");

  // Detailed modal inspection state
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  
  // Clipboard copied indicators
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Student level selector for AI suggestion
  const [selectedLevels, setSelectedLevels] = useState<Record<string, string>>({});

  // AI edit in dashboard
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editedSynthesis, setEditedSynthesis] = useState("");
  const [dashboardAiLoading, setDashboardAiLoading] = useState(false);
  const [dashboardAiError, setDashboardAiError] = useState("");

  // Selected submissions for bulk deletion
  const [selectedSubIds, setSelectedSubIds] = useState<string[]>([]);

  const fetchSubmissions = async () => {
    setIsLoading(true);
    try {
      const submissionsQuery = query(collection(db, "submissions"), orderBy("createdAt", "desc"));
      const snapshot = await getDocs(submissionsQuery);
      const fetchedSubmissions = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Submission[];

      setSubmissions(fetchedSubmissions);
    } catch (err: any) {
      alert(err.message || "정리 실패");
    } finally {
      setIsLoading(false);
    }
  };

  // Safe Session recovery / Load on mount
  useEffect(() => {
    const verifyAndFetch = async () => {
      setIsLoading(true);
      try {
        const submissionsQuery = query(collection(db, "submissions"), orderBy("createdAt", "desc"));
        const snapshot = await getDocs(submissionsQuery);
        const fetchedSubmissions = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Submission[];

        setSubmissions(fetchedSubmissions);
      } catch (error) {
        console.error("Failed to load submissions:", error);
      } finally {
        setIsLoading(false);
      }
    };

    verifyAndFetch();
  }, []);

  const handleDelete = async (id: string) => {
    if (!window.confirm("이 학생의 제출본을 정말 삭제하시겠습니까? 복구할 수 없습니다.")) return;

    try {
      await deleteDoc(doc(db, "submissions", id));

      setSubmissions(prev => prev.filter(sub => sub.id !== id));
      setSelectedSubIds(prev => prev.filter(item => item !== id));
      if (selectedSub?.id === id) {
        setSelectedSub(null);
      }
      alert("성공적으로 삭제되었습니다.");
    } catch (err: any) {
      alert(err.message || "삭제 실패");
    }
  };

  const handleDeleteAiSynthesis = async (id: string) => {
    if (!window.confirm("이 학생의 AI 작성 세특 초안을 정말 삭제하시겠습니까?")) return;

    try {
      await updateDoc(doc(db, "submissions", id), {
        aiSynthesis: ""
      });

      setSubmissions(prev => prev.map(s => s.id === id ? { ...s, aiSynthesis: "" } : s));
      alert("AI 작성 세특이 성공적으로 삭제되었습니다.");
    } catch (err: any) {
      alert(err.message || "AI 세특 삭제 실패");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedSubIds.length === 0) {
      alert("삭제할 학생 자료를 먼저 선택해주세요.");
      return;
    }

    if (!window.confirm(`선택한 ${selectedSubIds.length}명의 제출 자료를 정말 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.`)) {
      return;
    }

    setIsLoading(true);
    try {
      await Promise.all(
        selectedSubIds.map(id => deleteDoc(doc(db, "submissions", id)))
      );

      setSubmissions(prev => prev.filter(sub => !selectedSubIds.includes(sub.id)));
      if (selectedSub && selectedSubIds.includes(selectedSub.id)) {
        setSelectedSub(null);
      }
      setSelectedSubIds([]);
      alert("선택한 자료가 성공적으로 삭제되었습니다.");
    } catch (err: any) {
      alert(err.message || "선택 삭제 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const allFilteredIds = sortedSubmissions.map(sub => sub.id);
      setSelectedSubIds(allFilteredIds);
    } else {
      setSelectedSubIds([]);
    }
  };

  const handleSelectSub = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedSubIds(prev => [...prev, id]);
    } else {
      setSelectedSubIds(prev => prev.filter(item => item !== id));
    }
  };

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getFullReportText = (sub: Submission) => {
    return `[국제 관계의 이해 - 학생 보고서 원문]
■ 인적사항: 고등학교 2학년 (수업반: ${sub.studentInfo.lectureClass || "미정"}) / ${sub.studentInfo.classNum || "0"}반 ${sub.studentInfo.studentNum || "0"}번 성명: ${sub.studentInfo.name}
■ 활동주제: ${sub.studentInfo.activityTitle || "미지정"}

--------------------------------------------------
1. 탐구 동기 (Situation)
--------------------------------------------------
${sub.starData.situation || "미입력"}

--------------------------------------------------
2. 활동 목표 및 역할 (Task)
--------------------------------------------------
${sub.starData.task || "미입력"}

--------------------------------------------------
3. 참고 자료 (Action 1)
--------------------------------------------------
${sub.starData.actionBooks || "미입력"}

--------------------------------------------------
4. 사고 과정 및 판단 (Action 2)
--------------------------------------------------
${sub.starData.actionThoughts || "미입력"}

--------------------------------------------------
5. 위기 극복 및 해결 과정 (Action 3)
--------------------------------------------------
${sub.starData.actionProblems || "미입력"}

--------------------------------------------------
6. 배움과 변화 (Result 1)
--------------------------------------------------
${sub.starData.resultGrowth || "미입력"}

--------------------------------------------------
7. 후속 확장 탐구 (Result 2)
--------------------------------------------------
${sub.starData.resultExtension || "미입력"}

--------------------------------------------------
8. 학생 자율 작성 내용
--------------------------------------------------
${sub.starData.selfWrite || "미입력"}`.trim();
  };

  const handleDownloadReportText = (sub: Submission) => {
    const text = getFullReportText(sub);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    
    const filename = `[국제관계보고서]_2학년_${sub.studentInfo.lectureClass || "수업반"}_${sub.studentInfo.classNum || "0"}반_${sub.studentInfo.name}.txt`;
    
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Generate Gemini custom edit/synthesize on behalf of the teacher with specified level
  const handleRegenerateFromDashboard = async (sub: Submission, level: string = "상") => {
    setDashboardAiLoading(true);
    setDashboardAiError("");
    try {
      const response = await fetch("/api/ai/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ starData: sub.starData, studentInfo: sub.studentInfo, level }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "AI 호출 실패");
      }

      const data = await response.json();
      setEditedSynthesis(data.text);
    } catch (error: any) {
      setDashboardAiError(error.message || "AI 세특 초안 추천 중 오류가 발생했습니다.");
    } finally {
      setDashboardAiLoading(false);
    }
  };

  // Download raw UTF-8 CSV strictly utilizing a Byte Order Mark (BOM) to prevent Korean breakage on Microsoft Excel
  const handleExportCSV = () => {
    const targetSubmissions = sortedSubmissions;
    if (targetSubmissions.length === 0) {
      alert("출력할 수합 데이터가 없습니다.");
      return;
    }

    const headers = [
      "학년", "수업반", "반", "번호", "성명", 
      "활동기록 전체(STAR 및 자율)", "AI추천세특초안(선택 수준)"
    ];

    const escapeCSV = (str: string) => {
      if (!str) return '""';
      // Replace double quotes with doubled double quotes, and wrap the whole thing in quotes
      return `"${str.replace(/"/g, '""')}"`;
    };

    const csvRows = [headers.join(",")];

    targetSubmissions.forEach(sub => {
      const combinedActivity = [
        sub.starData.situation ? `[1. 탐구동기 (Situation)]\n${sub.starData.situation}` : "",
        sub.starData.task ? `[2. 활동목표 (Task)]\n${sub.starData.task}` : "",
        sub.starData.actionBooks ? `[3. 참고자료 (Action 1)]\n${sub.starData.actionBooks}` : "",
        sub.starData.actionThoughts ? `[4. 사고과정 (Action 2)]\n${sub.starData.actionThoughts}` : "",
        sub.starData.actionProblems ? `[5. 문제 및 해결 (Action 3)]\n${sub.starData.actionProblems}` : "",
        sub.starData.resultGrowth ? `[6. 배움과 성장 (Result 1)]\n${sub.starData.resultGrowth}` : "",
        sub.starData.resultExtension ? `[7. 후속 확장 활동 (Result 2)]\n${sub.starData.resultExtension}` : "",
        sub.starData.selfWrite ? `[8. 자율작성내용]\n${sub.starData.selfWrite}` : "",
        sub.originalSynthesis ? `[9. 학생 스스로 완성한 종합 초안]\n${sub.originalSynthesis}` : ""
      ].filter(Boolean).join("\n\n");

      const row = [
        escapeCSV(sub.studentInfo.grade?.toString() || ""),
        escapeCSV(sub.studentInfo.lectureClass || ""),
        escapeCSV(sub.studentInfo.classNum || ""),
        escapeCSV(sub.studentInfo.studentNum || ""),
        escapeCSV(sub.studentInfo.name),
        escapeCSV(combinedActivity),
        escapeCSV(sub.aiSynthesis)
      ];
      csvRows.push(row.join(","));
    });

    // Excel Hangeul UTF-8 compatibility prefix
    const csvContent = "\uFEFF" + csvRows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `국제관계의이해_세특수합보고서_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Extract classes options based on submissions to make filter dynamic
  const classesList = Array.from(new Set(submissions.map(sub => sub.studentInfo.classNum))).filter(Boolean).sort();
  const lectureClassesList = Array.from(new Set(submissions.map(sub => sub.studentInfo.lectureClass))).filter(Boolean).sort();

  // Search filter matching
  const filteredSubmissions = submissions.filter(sub => {
    const info = sub.studentInfo;
    const query = searchQuery.toLowerCase();
    const matchesSearch = 
      info.name.toLowerCase().includes(query) || 
      (info.activityTitle && info.activityTitle.toLowerCase().includes(query)) ||
      (info.lectureClass && info.lectureClass.toLowerCase().includes(query)) ||
      info.classNum.toLowerCase().includes(query) || 
      info.studentNum.toLowerCase().includes(query);

    const matchesGrade = selectedGrade === "all" || info.grade?.toString() === selectedGrade;
    const matchesClass = selectedClass === "all" || info.classNum === selectedClass;
    const matchesLectureClass = selectedLectureClass === "all" || info.lectureClass === selectedLectureClass;

    return matchesSearch && matchesGrade && matchesClass && matchesLectureClass;
  });

  // Sort matched submissions
  const sortedSubmissions = [...filteredSubmissions].sort((a, b) => {
    if (sortBy === "studentNum") {
      const gradeA = a.studentInfo.grade || 0;
      const gradeB = b.studentInfo.grade || 0;
      if (gradeA !== gradeB) return gradeA - gradeB;

      const classA = parseInt(a.studentInfo.classNum, 10);
      const classB = parseInt(b.studentInfo.classNum, 10);
      const isNumClassA = !isNaN(classA);
      const isNumClassB = !isNaN(classB);
      if (isNumClassA && isNumClassB) {
        if (classA !== classB) return classA - classB;
      } else if (a.studentInfo.classNum !== b.studentInfo.classNum) {
        return a.studentInfo.classNum.localeCompare(b.studentInfo.classNum);
      }

      const numA = parseInt(a.studentInfo.studentNum, 10);
      const numB = parseInt(b.studentInfo.studentNum, 10);
      const isNumA = !isNaN(numA);
      const isNumB = !isNaN(numB);
      if (isNumA && isNumB) {
        if (numA !== numB) return numA - numB;
      } else if (a.studentInfo.studentNum !== b.studentInfo.studentNum) {
        return a.studentInfo.studentNum.localeCompare(b.studentInfo.studentNum);
      }

      return a.studentInfo.name.localeCompare(b.studentInfo.name);
    } else {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
  });

  return (
    <div className="space-y-6" id="teacher-dashboard-panel">
      {/* 1. Header with Stats and Dashboard control widgets */}
      <div className="bg-stone-900 text-stone-100 p-6 rounded-3xl shadow-md flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="bg-amber-500 text-amber-950 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
              ADMIN MODE
            </span>
            <span className="text-stone-400 text-xs font-mono">가장 최근 수합 활성화</span>
          </div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-amber-200 to-white bg-clip-text text-transparent">
            고등학교 「국제 관계의 이해」 세특 종합 수합망
          </h2>
          <p className="text-xs text-stone-400 mt-1">
            학생들이 제출한 STAR 형식 분석 보고서를 한데 모아 조회하고, 원격 AI로 초안을 다듬어 NEIS 기재용 CSV로 다운로드하는 비서실입니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onBackToForm}
            className="bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            학생 작성창으로
          </button>

          <button
            onClick={fetchSubmissions}
            className="bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 p-2 rounded-xl transition shadow flex items-center justify-center"
            title="새로고침"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={handleExportCSV}
            className="bg-amber-500 hover:bg-amber-600 active:scale-98 text-stone-950 px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow"
          >
            <FileSpreadsheet className="w-4 h-4" />
            엑셀용 CSV 내보내기 (BOM)
          </button>
        </div>
      </div>

      {/* 3. Submissions Numerical Overview cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 p-5 rounded-2xl shadow-sm text-center">
          <span className="text-gray-400 text-xs font-semibold block mb-1">총 수합 건수</span>
          <strong className="text-3xl font-black text-amber-600">{submissions.length} 건</strong>
        </div>
        <div className="bg-white border border-gray-200 p-5 rounded-2xl shadow-sm text-center">
          <span className="text-gray-400 text-xs font-semibold block mb-1">2학년 누적 제출</span>
          <strong className="text-2xl font-bold text-gray-700">
            {submissions.filter(s => s.studentInfo.grade === 2).length}명
          </strong>
        </div>
        <div className="bg-white border border-gray-200 p-5 rounded-2xl shadow-sm text-center">
          <span className="text-gray-400 text-xs font-semibold block mb-1">수업반 수합 종류</span>
          <strong className="text-2xl font-bold text-gray-700">
            {lectureClassesList.length} 개 반
          </strong>
        </div>
        <div className="bg-white border border-gray-200 p-5 rounded-2xl shadow-sm text-center">
          <span className="text-gray-400 text-xs font-semibold block mb-1">미완성(종합 미작성)</span>
          <strong className="text-2xl font-bold text-rose-600">
            {submissions.filter(s => !s.originalSynthesis && !s.aiSynthesis).length}명
          </strong>
        </div>
      </div>

      {/* 4. Filter section */}
      <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 flex flex-col md:flex-row items-center gap-4">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            placeholder="학생 성명, 활동 주제, 반, 수업반 검색..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-gray-200 focus:outline-none focus:border-amber-600 pl-10 pr-4 py-2.5 rounded-xl text-sm text-gray-800"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-gray-500 font-semibold">
            <SlidersHorizontal className="w-4 h-4 text-gray-400" />
            학년 필터
          </div>
          <select
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value)}
            className="bg-white border border-gray-200 px-3 py-2 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none"
          >
            <option value="all">전체 학년</option>
            <option value="2">2학년</option>
          </select>

          <select
            value={selectedLectureClass}
            onChange={(e) => setSelectedLectureClass(e.target.value)}
            className="bg-white border border-gray-200 px-3 py-2 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none"
          >
            <option value="all">전체 수업반</option>
            {lectureClassesList.map(lCls => (
              <option key={lCls} value={lCls}>수업반 {lCls}</option>
            ))}
          </select>

          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="bg-white border border-gray-200 px-3 py-2 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none"
          >
            <option value="all">전체 반</option>
            {classesList.map(cls => (
              <option key={cls} value={cls}>{cls}반</option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "recent" | "studentNum")}
            className="bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl text-xs font-bold text-amber-800 focus:outline-none"
          >
            <option value="recent">최신순 정렬</option>
            <option value="studentNum">번호순 정렬</option>
          </select>
        </div>
      </div>

      {/* 5. Submissions List */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-100/60 border border-stone-200 p-3.5 rounded-2xl px-5">
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-bold text-stone-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={sortedSubmissions.length > 0 && sortedSubmissions.every(sub => selectedSubIds.includes(sub.id))}
                ref={(input) => {
                  if (input) {
                    const someSelected = sortedSubmissions.some(sub => selectedSubIds.includes(sub.id));
                    const allSelected = sortedSubmissions.every(sub => selectedSubIds.includes(sub.id));
                    input.indeterminate = someSelected && !allSelected;
                  }
                }}
                onChange={(e) => handleSelectAll(e.target.checked)}
                className="rounded border-gray-300 text-amber-600 focus:ring-amber-500 w-4 h-4 cursor-pointer"
              />
              전체 선택
            </label>
            <span className="text-xs text-stone-500 font-medium">
              선택됨: <strong className="text-amber-700 font-bold">{selectedSubIds.filter(id => submissions.some(s => s.id === id)).length}</strong> / {sortedSubmissions.length}개
            </span>
          </div>
          
          <div className="flex items-center gap-2.5">
            {selectedSubIds.length > 0 && (
              <button
                type="button"
                onClick={handleBulkDelete}
                className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Trash2 className="w-3.5 h-3.5" />
                선택한 자료 삭제 ({selectedSubIds.length}개)
              </button>
            )}
            <button
              onClick={onBackToForm}
              className="text-xs text-amber-700 hover:text-amber-900 font-bold flex items-center gap-1"
            >
              ← 새로운 보고서 수동 제출화면으로
            </button>
          </div>
        </div>

        {sortedSubmissions.length === 0 ? (
          <div className="bg-white border border-gray-200 border-dashed rounded-3xl p-10 text-center text-gray-400 text-sm">
            제출된 학생 보고서가 존재하지 않거나, 검색 조건에 부합하는 학생이 없습니다.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {sortedSubmissions.map((sub) => {
              const currentLevel = selectedLevels[sub.id] || "상";
              return (
                <div
                  key={sub.id}
                  className="bg-white border border-gray-200 rounded-2xl shadow-sm hover:ring-1 hover:ring-amber-500/35 transition-all p-5"
                >
                  {/* Brief header info */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-gray-100 pb-3 mb-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        type="checkbox"
                        checked={selectedSubIds.includes(sub.id)}
                        onChange={(e) => handleSelectSub(sub.id, e.target.checked)}
                        className="rounded border-gray-300 text-amber-600 focus:ring-amber-500 w-4.5 h-4.5 cursor-pointer"
                        title="선택"
                      />
                      <span className="bg-amber-100/80 text-amber-900 text-xs font-black px-2.5 py-1 rounded-lg">
                        {sub.studentInfo.grade}학년 {sub.studentInfo.lectureClass ? `수업반 ${sub.studentInfo.lectureClass}` : "반미지정"} | {sub.studentInfo.classNum}반 {sub.studentInfo.studentNum}번
                      </span>
                      <strong className="text-base text-gray-900 font-bold">{sub.studentInfo.name}</strong>
                      
                      {sub.studentInfo.activityTitle ? (
                        <span className="bg-stone-100 text-stone-800 text-xs font-medium px-2.5 py-1 rounded-md border border-stone-200">
                          활동주제: {sub.studentInfo.activityTitle}
                        </span>
                      ) : (
                        <span className="bg-rose-50 text-rose-700 text-xs font-medium px-2.5 py-1 rounded-md border border-rose-100">
                          활동주제 미지정
                        </span>
                      )}

                      <span className="text-[10px] text-gray-400 font-mono">
                        {new Date(sub.createdAt).toLocaleString("ko-KR", { hour12: false })}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setSelectedSub(selectedSub?.id === sub.id ? null : sub)}
                        className="bg-amber-50 hover:bg-amber-100 text-amber-800 px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1"
                      >
                        {selectedSub?.id === sub.id ? "STAR 원문 접기" : "STAR 원문 보기"}
                      </button>

                      <button
                        onClick={() => handleDelete(sub.id)}
                        className="text-red-600 hover:bg-red-50 p-2 rounded-lg transition"
                        title="삭제"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Core Content Layout */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                    {/* Left side: Student Info and Level Selection */}
                    <div className="md:col-span-4 bg-gray-50/50 rounded-xl p-4 border border-gray-200/60 space-y-4">
                      <div>
                        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">세특 레벨 설정 (상·중·하)</h4>
                        <div className="grid grid-cols-3 gap-1.5">
                          {["상", "중", "하"].map((lvl) => {
                            const isSelected = currentLevel === lvl;
                            return (
                              <button
                                key={lvl}
                                type="button"
                                onClick={() => setSelectedLevels(prev => ({ ...prev, [sub.id]: lvl }))}
                                className={`py-1.5 text-xs font-bold rounded-lg transition-all border ${
                                  isSelected
                                    ? "bg-amber-600 border-amber-600 text-white shadow-sm"
                                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-100"
                                }`}
                              >
                                {lvl} 수준
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          onClick={async () => {
                            setEditingSubId(sub.id);
                            setEditedSynthesis("");
                            setDashboardAiLoading(true);
                            setDashboardAiError("");
                            try {
                              const level = selectedLevels[sub.id] || "상";
                              const response = await fetch("/api/ai/suggest", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ starData: sub.starData, studentInfo: sub.studentInfo, level }),
                              });

                              if (!response.ok) {
                                const errorData = await response.json();
                                throw new Error(errorData.error || "AI 호출 실패");
                              }

                              const data = await response.json();

                              // Auto PATCH save standard using Firestore client SDK
                              await updateDoc(doc(db, "submissions", sub.id), {
                                aiSynthesis: data.text
                              });

                              setSubmissions(prev => prev.map(s => s.id === sub.id ? { ...s, aiSynthesis: data.text } : s));
                              setEditedSynthesis(data.text);
                            } catch (e: any) {
                              setDashboardAiError(e.message || "추천 도중 오류 발생");
                            } finally {
                              setDashboardAiLoading(false);
                            }
                          }}
                          disabled={dashboardAiLoading && editingSubId === sub.id}
                          className="w-full bg-stone-900 hover:bg-stone-850 disabled:bg-stone-400 text-amber-400 font-bold text-xs py-2.5 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {dashboardAiLoading && editingSubId === sub.id ? "지능형 분석 중..." : `${currentLevel} 수준 세특 자동 작성`}
                        </button>
                      </div>

                      {editingSubId === sub.id && dashboardAiError && (
                        <div className="bg-red-50 text-red-700 text-[11px] p-2.5 rounded-lg border border-red-100">
                          {dashboardAiError}
                        </div>
                      )}
                    </div>

                    {/* Right side: AI automatic suggestion text segment */}
                    <div className="md:col-span-8 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[11px] font-bold text-indigo-700 font-sans flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                            지정된 기준에 맞춘 AI 세특 추천 단락 (실시간 자동저장)
                          </span>
                          
                          {sub.aiSynthesis && (
                            <span className="text-[10px] text-gray-400 font-mono">
                              공백 포함 {sub.aiSynthesis.length} 자
                            </span>
                          )}
                        </div>

                        {sub.aiSynthesis ? (
                          <div className="bg-indigo-50/40 text-indigo-950 text-xs leading-relaxed p-4 rounded-xl border border-indigo-100/70 shadow-inner whitespace-pre-wrap font-sans font-medium min-h-[110px]">
                            {sub.aiSynthesis}
                          </div>
                        ) : (
                          <div className="bg-gray-50 text-gray-400 text-xs flex flex-col items-center justify-center py-8 rounded-xl border border-gray-200/60 leading-relaxed min-h-[110px]">
                            <p className="font-medium text-gray-400">아직 AI로 세특을 작성하지 않았습니다.</p>
                            <p className="text-[10px] text-gray-400 mt-1">좌측에서 수준을 선택하고 자동 작성 버튼을 클릭하세요!</p>
                          </div>
                        )}
                      </div>

                      {sub.aiSynthesis && (
                        <div className="flex justify-end gap-2 mt-3">
                          <button
                            type="button"
                            onClick={() => handleDeleteAiSynthesis(sub.id)}
                            className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            AI 세특 삭제
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCopyText(sub.aiSynthesis, `${sub.id}_dash_ai`)}
                            className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-sm border border-indigo-100"
                          >
                            {copiedId === `${sub.id}_dash_ai` ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-green-600" />
                                클립보드에 복사 완료!
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                이 추천단락 복사하기
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Expanded STAR details representation */}
                  {selectedSub?.id === sub.id && (
                    <div className="bg-amber-50/20 border border-amber-200/40 rounded-xl p-5 mt-5 space-y-5 animate-fade-in text-xs">
                      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-amber-150 pb-2 mb-2 gap-3">
                        <h4 className="text-sm font-black text-amber-900 flex items-center gap-1.5">
                          <Layers className="w-4 h-4 text-amber-700" />
                          학생 작성 STAR 보고서 원문 분석
                        </h4>
                        <span className="text-[11px] text-amber-800 font-medium">※ 각 항목별 원문 및 하나의 칸 아래에서 한 번에 복사, 다운로드가 가능합니다.</span>
                      </div>

                      {/* Consolidated View & Download Box */}
                      <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200 pb-2">
                          <div>
                            <span className="font-bold text-stone-800 text-xs flex items-center gap-1.5">
                              <FileSpreadsheet className="w-4 h-4 text-green-600" />
                              통합 보고서 원문 (하나의 칸에서 조회 및 다운로드)
                            </span>
                            <p className="text-[10px] text-stone-500 font-medium">모든 STAR 구성 항목을 한눈에 보고 낱개 다운로드 대신 통째로 파일화하여 보관할 수 있습니다.</p>
                          </div>
                          
                          <div className="flex items-center gap-1.5 self-end sm:self-auto">
                            <button
                              type="button"
                              onClick={() => handleCopyText(getFullReportText(sub), `${sub.id}_full_copy`)}
                              className="bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                            >
                              {copiedId === `${sub.id}_full_copy` ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-green-600" />
                                  복사 완료
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5 text-stone-600" />
                                  전체 복사
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDownloadReportText(sub)}
                              className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                            >
                              <Download className="w-3.5 h-3.5" />
                              TXT 파일 다운로드
                            </button>
                          </div>
                        </div>

                        <textarea
                          readOnly
                          value={getFullReportText(sub)}
                          className="w-full h-64 bg-stone-100 border border-stone-200 text-xs font-mono text-stone-800 p-3 rounded-lg leading-relaxed focus:outline-none focus:ring-0 cursor-text resize-y"
                          onClick={(e) => (e.target as HTMLTextAreaElement).select()}
                          title="클릭 시 전체 텍스트가 선택됩니다"
                        />
                        <div className="text-[10px] text-stone-400 font-medium flex justify-between">
                          <span>※ 텍스트 칸 안을 클릭하면 전체 선택이 되어 손쉽게 옮길 수 있습니다.</span>
                          <span>총 분량: 약 {getFullReportText(sub).length} 자</span>
                        </div>
                      </div>

                      {/* Detailed grid breakdowns */}
                      <div className="space-y-4">
                        <h5 className="font-bold text-amber-950 border-b border-amber-100 pb-1 text-xs">세부 STAR 항목별 조회</h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <strong className="text-amber-950 font-semibold block mb-0.5">S. 탐구(활동) 동기</strong>
                            <p className="bg-white p-2.5 rounded-lg border border-amber-100/60 leading-relaxed text-gray-700 whitespace-pre-wrap">{sub.starData.situation || "미작성"}</p>
                          </div>
                          <div>
                            <strong className="text-amber-950 font-semibold block mb-0.5">T. 구체적 활동 목표 및 역할</strong>
                            <p className="bg-white p-2.5 rounded-lg border border-amber-100/60 leading-relaxed text-gray-700 whitespace-pre-wrap">{sub.starData.task || "미작성"}</p>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <strong className="text-amber-950 font-bold block">A. 구체적 과정 (Action)</strong>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="bg-white p-2.5 rounded-lg border border-amber-100/40">
                              <span className="text-[10px] font-bold text-gray-400 block mb-0.5">A-1. 참고 자료 출처 및 독서</span>
                              <p className="leading-relaxed text-gray-700 whitespace-pre-wrap">{sub.starData.actionBooks || "미작성"}</p>
                            </div>
                            <div className="bg-white p-2.5 rounded-lg border border-amber-100/40">
                              <span className="text-[10px] font-bold text-gray-400 block mb-0.5">A-2. 자신만의 독자적 논리/판단</span>
                              <p className="leading-relaxed text-gray-700 whitespace-pre-wrap">{sub.starData.actionThoughts || "미작성"}</p>
                            </div>
                            <div className="bg-white p-2.5 rounded-lg border border-amber-100/40">
                              <span className="text-[10px] font-bold text-gray-400 block mb-0.5">A-3. 위기 봉착 및 극복과정</span>
                              <p className="leading-relaxed text-gray-700 whitespace-pre-wrap">{sub.starData.actionProblems || "미작성"}</p>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <strong className="text-amber-950 font-semibold block mb-0.5">R-1. 배움과 양적 성장 내용</strong>
                            <p className="bg-white p-2.5 rounded-lg border border-amber-100/60 leading-relaxed text-gray-700 whitespace-pre-wrap">{sub.starData.resultGrowth || "미작성"}</p>
                          </div>
                          <div>
                            <strong className="text-amber-950 font-semibold block mb-0.5">R-2. 꼬리를 무는 확장 후속 질문</strong>
                            <p className="bg-white p-2.5 rounded-lg border border-amber-100/60 leading-relaxed text-gray-700 whitespace-pre-wrap">{sub.starData.resultExtension || "미작성"}</p>
                          </div>
                        </div>

                        {sub.starData.selfWrite && (
                          <div className="mt-1">
                            <strong className="text-amber-950 font-semibold block mb-0.5">★ 학생 추가/자율 작성 기록</strong>
                            <p className="bg-stone-50 p-2.5 rounded-lg border border-stone-200 leading-relaxed text-gray-700 whitespace-pre-wrap">{sub.starData.selfWrite}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

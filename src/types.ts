export interface StudentInfo {
  name: string;
  grade: number;          // 2학년 고정
  classNum: string;       // 반
  studentNum: string;     // 번호
  lectureClass: string;   // 수업반 (예: A~D)
  activityTitle: string;  // 활동 주제
}

export interface StarData {
  situation: string;      // 탐구 동기
  task: string;           // 활동 목표 및 역할
  actionBooks: string;    // Action - 참고 자료
  actionThoughts: string; // Action - 사고 과정
  actionProblems: string; // Action - 문제 및 해결
  resultGrowth: string;   // Result - 배움과 변화
  resultExtension: string; // Result - 확장 활동
  selfWrite?: string;     // 자율 작성 (추가 의견 및 셀프 초안)
}

export interface Submission {
  id: string;
  studentInfo: StudentInfo;
  starData: StarData;
  originalSynthesis: string; // 그래서! (600자) 종합
  aiSynthesis: string;       // AI가 생성한 세특 추천/초안
  createdAt: string;
}

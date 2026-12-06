// Feature switches. Professor features (course codes, professor dashboard, course-wide exams) stay hidden
// until Mo3ed has agreements with faculties; the code and database support remain in place.
export const PROFESSORS = import.meta.env.VITE_PROFESSORS === "1";

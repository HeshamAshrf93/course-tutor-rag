// Feature switches. Professor features (course codes, professor dashboard, course-wide exams) stay hidden
// until Mo3ed has agreements with faculties; the code and database support remain in place. Hesham put them on hold on 2 Jan 2027: nobody sees them now, admins included.
export const PROFESSORS = import.meta.env.VITE_PROFESSORS === "1";

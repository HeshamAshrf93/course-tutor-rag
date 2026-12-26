// Sample data for guest mode: one subject (Data Structures) with two real-looking lectures, ready lessons,
// a midterm with a study plan, and lecture summaries. Everything is pre-written; no AI call is made.

// The subject shows as open until the end of the current term, like a real paid subject.
const termEnd = () => { const d = new Date(); const y = d.getMonth() < 2 || d.getMonth() >= 9 ? d.getFullYear() + (d.getMonth() >= 9 ? 1 : 0) : d.getFullYear(); return d.getMonth() < 2 || d.getMonth() >= 9 ? `${y}-02-28T21:59:59Z` : `${y}-09-30T20:59:59Z`; };
const cairoDay = (offset = 0) => new Date(Date.now() + offset * 864e5).toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });

const STACK_SECTIONS = [
  { idx: 0, page_from: 1, page_to: 4, chapter: "Stack ADT",
    body: "A stack is a linear data structure that follows the LIFO principle: Last In, First Out. The last element added is the first one removed. Main operations: push(x) adds x to the top, pop() removes and returns the top element, peek() returns the top without removing it, isEmpty() checks whether the stack has no elements. All of them run in O(1) time." },
  { idx: 1, page_from: 5, page_to: 8, chapter: "Array implementation",
    body: "A stack can be implemented with an array and an integer top that stores the index of the top element. Initially top = -1. push: if top == capacity - 1 the stack is full (overflow); otherwise top++ and arr[top] = x. pop: if top == -1 the stack is empty (underflow); otherwise return arr[top--]." },
  { idx: 2, page_from: 9, page_to: 12, chapter: "Applications",
    body: "Stacks are used to check balanced parentheses: scan the expression, push every opening bracket, and on every closing bracket pop and check it matches. The expression is balanced if every closing bracket matched and the stack is empty at the end. Stacks are also used for undo in editors, the function call stack, and converting infix expressions to postfix." },
];

const QUEUE_SECTIONS = [
  { idx: 0, page_from: 1, page_to: 5, chapter: "Queue ADT",
    body: "A queue is a linear data structure that follows FIFO: First In, First Out. Elements are added at the rear with enqueue(x) and removed from the front with dequeue(). front() returns the first element without removing it. Example: a printer queue or people waiting in line." },
  { idx: 1, page_from: 6, page_to: 10, chapter: "Circular queue",
    body: "In an array queue, dequeue leaves empty cells at the start. A circular queue reuses them: rear = (rear + 1) % capacity and front = (front + 1) % capacity. The queue is full when (rear + 1) % capacity == front." },
];

const stackViz = { type: "stack", frames: [
  { label: "push(3)", items: ["3"], focus: 0 }, { label: "push(7)", items: ["7", "3"], focus: 0 },
  { label: "push(5)", items: ["5", "7", "3"], focus: 0 }, { label: "pop() → 5", items: ["7", "3"], focus: null }] };

const LESSONS = {
  "stack:0": {
    title: "يعني إيه Stack؟",
    steps: [
      { say: "تخيّل كومة أطباق في المطبخ. آخر طبق بتحطه فوق، هو أول طبق بتشيله. ده بالظبط الـ stack، واسمه LIFO يعني Last In, First Out.", board: { heading: "LIFO", points: ["آخر حاجة تدخل = أول حاجة تطلع", "زي كومة الأطباق"], code: null }, page: 1 },
      { say: "عندنا أربع عمليات أساسية: push بتحط عنصر فوق، pop بتشيل اللي فوق وترجعه، peek بتبص على اللي فوق من غير ما تشيله، و isEmpty بتشوف هو فاضي ولا لأ.", board: { heading: "العمليات", points: ["push(x): حط فوق", "pop(): شيل اللي فوق", "peek(): بص على اللي فوق", "isEmpty(): فاضي؟"], code: null }, page: 2, viz: stackViz },
      { say: "والحلو إن كل العمليات دي بتاخد O(1)، يعني نفس الوقت مهما الـ stack كبر، لأننا دايماً شغالين على العنصر اللي فوق بس.", board: { heading: "السرعة", points: ["كل العمليات O(1)", "بنتعامل مع الـ top بس"], code: null }, page: 4 },
    ],
    check: { question: "عملنا push(3) ثم push(7) ثم push(5) ثم pop(). إيه اللي فوق دلوقتي؟", options: ["3", "7", "5", "الـ stack فاضي"], answer_index: 1, explain: "الـ pop شال 5 لأنه آخر حاجة دخلت، فاللي فوق بقى 7." },
    summary: ["الـ stack بيمشي بـ LIFO", "push و pop و peek و isEmpty كلهم O(1)"],
  },
  "stack:1": {
    title: "Stack بالـ Array",
    steps: [
      { say: "عشان نعمل stack بـ array، محتاجين array ومتغير اسمه top بيشاور على آخر عنصر. في الأول top بيساوي -1، يعني مفيش حاجة.", board: { heading: "الفكرة", points: ["array + متغير top", "في الأول top = -1"], code: null }, page: 5 },
      { say: "في الـ push بنتأكد الأول إن الـ stack مش مليان، يعني top مش آخر index. لو مليان ده اسمه overflow. لو لأ، بنزوّد top ونحط العنصر.", board: { heading: "push", points: ["لو top == capacity - 1 يبقى overflow"], code: "void push(int x) {\n  if (top == capacity - 1) { overflow(); return; }\n  arr[++top] = x;\n}" }, page: 6 },
      { say: "وفي الـ pop العكس: لو top بيساوي -1 يبقى الـ stack فاضي، وده اسمه underflow. غير كده بنرجّع arr[top] وننقّص top.", board: { heading: "pop", points: ["لو top == -1 يبقى underflow"], code: "int pop() {\n  if (top == -1) { underflow(); return -1; }\n  return arr[top--];\n}" }, page: 8 },
    ],
    check: { question: "Stack حجمه 5 والـ top بيساوي 4. نعمل push. إيه اللي هيحصل؟", options: ["العنصر هيتحط في index 5", "overflow", "underflow", "الـ top يرجع -1"], answer_index: 1, explain: "top = capacity - 1 يعني الـ stack مليان، فالـ push هيدي overflow." },
    summary: ["top بيبدأ من -1", "overflow لما يتملى، و underflow لما يفضى"],
  },
  "stack:2": {
    title: "استخدامات الـ Stack",
    steps: [
      { say: "أشهر سؤال امتحان: هل الأقواس متوازنة؟ بنمشي على الـ expression، وأي قوس مفتوح نعمله push. ولما نلاقي قوس مقفول نعمل pop ونتأكد إنه من نفس النوع.", board: { heading: "Balanced parentheses", points: ["قوس مفتوح ← push", "قوس مقفول ← pop وقارن"], code: null }, page: 9 },
      { say: "في الآخر لازم الـ stack يبقى فاضي. لو فضل فيه أقواس يبقى فيه قوس اتفتح ومتقفلش، والـ expression مش متوازنة.", board: { heading: "الشرط", points: ["كل قوس مقفول لقى شريكه", "الـ stack فاضي في الآخر"], code: null }, page: 10 },
      { say: "وفيه استخدامات تانية كتير: الـ undo في أي برنامج، والـ call stack اللي بيشغّل الـ functions، وتحويل infix لـ postfix.", board: { heading: "استخدامات تانية", points: ["Undo", "Function call stack", "Infix → Postfix"], code: null }, page: 12 },
    ],
    check: { question: "أنهي expression متوازنة؟", options: ["( [ ) ]", "( [ ] )", "( ( )", "] ["], answer_index: 1, explain: "في ( [ ] ) كل قوس اتقفل بنفس نوعه وبالترتيب، والـ stack فضي في الآخر." },
    summary: ["التوازن: push للمفتوح، و pop ومقارنة للمقفول", "الـ stack لازم يفضى في الآخر"],
  },
  "queue:0": {
    title: "يعني إيه Queue؟",
    steps: [
      { say: "الـ queue زي طابور العيش بالظبط: اللي جه الأول يتخدم الأول. ده اسمه FIFO، يعني First In, First Out.", board: { heading: "FIFO", points: ["أول حاجة تدخل = أول حاجة تطلع", "زي الطابور"], code: null }, page: 1 },
      { say: "بنضيف من ورا بـ enqueue، ونشيل من قدام بـ dequeue، و front بيورينا أول واحد من غير ما يشيله.", board: { heading: "العمليات", points: ["enqueue(x): ضيف في الآخر", "dequeue(): شيل من الأول", "front(): بص على الأول"], code: null }, page: 3 },
    ],
    check: { question: "عملنا enqueue(1) ثم enqueue(2) ثم enqueue(3) ثم dequeue(). مين اللي في الأول دلوقتي؟", options: ["1", "2", "3", "الـ queue فاضي"], answer_index: 1, explain: "الـ dequeue شال 1 لأنه أول واحد دخل، فبقى 2 في الأول." },
    summary: ["الـ queue بيمشي بـ FIFO", "enqueue من ورا و dequeue من قدام"],
  },
  "queue:1": {
    title: "Circular Queue",
    steps: [
      { say: "مشكلة الـ queue العادي بالـ array إن كل dequeue بيسيب خانة فاضية في الأول ومش بنستخدمها تاني. الحل إننا نلف ونرجع للأول، وده الـ circular queue.", board: { heading: "المشكلة", points: ["الخانات الأولانية بتضيع"], code: null }, page: 6 },
      { say: "اللف ده بيتعمل بالـ modulo: rear = (rear + 1) % capacity. والـ queue يبقى مليان لما (rear + 1) % capacity يساوي front.", board: { heading: "الحل", points: ["rear = (rear + 1) % capacity", "مليان لو (rear + 1) % capacity == front"], code: null }, page: 8 },
    ],
    check: { question: "capacity = 5 و rear = 4. بعد enqueue، الـ rear هيبقى كام؟", options: ["5", "0", "4", "1"], answer_index: 1, explain: "(4 + 1) % 5 = 0، فالـ rear بيلف ويرجع للأول." },
    summary: ["الـ circular queue بيستخدم الخانات الفاضية تاني", "اللف بالـ modulo"],
  },
};

// The guest's past answers: strong in the stack basics, weak in balanced parentheses (40%).
const SAMPLE_ANSWERS = {
  "stack:0": { lesson_done: 1, predict_right: 1, check_right: 2, review_right: 1 },
  "stack:1": { lesson_done: 1, predict_wrong: 1, check_right: 2 },
  "stack:2": { lesson_done: 1, predict_wrong: 1, check_wrong: 1, review_wrong: 1, check_right: 2 },
};

// Worked examples and line-by-line code, one entry per lesson step.
const EXAMPLES = {
  "stack:0": [
    "حطيت طبق أحمر، وبعده أزرق، وبعده أخضر. لو عايز تاخد طبق، هتاخد الأخضر الأول، بعده الأزرق، وآخر واحد الأحمر.",
    "push(3) يبقى فيه 3. push(7) يبقى 7 فوق 3. peek() ترجّع 7 وهو لسه مكانه. pop() ترجّع 7 وتشيله، فيفضل 3 بس.",
    "لو الـ stack فيه 10 عناصر أو مليون عنصر، الـ pop بتشيل اللي فوق بس، يعني خطوة واحدة في الحالتين."
  ],
  "stack:1": [
    "array حجمها 5 والـ stack فاضي: top = -1. بعد أول push، top يبقى 0. بعد تاني push، top يبقى 1.",
    "capacity = 3 و top = 1. push(9): الـ top يبقى 2 و arr[2] = 9. لو عملنا push تاني، top بيساوي capacity - 1، يعني overflow.",
    "arr = [4, 8, 6] و top = 2. pop() ترجّع 6 والـ top يبقى 1. الـ 6 لسه في الـ array بس مابقاش محسوب من الـ stack."
  ],
  "stack:2": [
    "( [ ] ): نعمل push لـ ( وبعدها push لـ [. جه ] فنعمل pop نلاقي [، تمام. جه ) فنعمل pop نلاقي (، تمام.",
    "( ( ): عملنا push مرتين و pop مرة واحدة. فضل ( في الـ stack، يبقى مش متوازنة.",
    "في Word كتبت كلمة وبعدين لوّنتها. Ctrl+Z بيرجّع التلوين الأول لأنه آخر حاجة عملتها."
  ],
  "queue:0": [
    "أحمد وقف في الطابور، وبعده منى، وبعدها علي. أول واحد هياخد العيش أحمد، وبعده منى، وبعدها علي.",
    "enqueue(5) وبعدها enqueue(8): الـ queue بقى 5 ثم 8. front() ترجّع 5. dequeue() تشيل 5، فيبقى 8 في الأول."
  ],
  "queue:1": [
    "array حجمها 5 ومليانة. عملنا dequeue مرتين، ففضيت خانة 0 وخانة 1، بس الـ rear واقف في الآخر ومش عارف يستخدمهم.",
    "capacity = 5 و rear = 3: بعد enqueue يبقى (3 + 1) % 5 = 4. بعد enqueue كمان يبقى (4 + 1) % 5 = 0، يعني رجعنا لأول الـ array."
  ]
};
const CODE_LINES = {
  "stack:1": {
    "1": [
      {
        "code": "void push(int x) {",
        "explain": "function بتاخد العنصر x اللي عايزين نحطه، ومش بترجّع حاجة."
      },
      {
        "code": "  if (top == capacity - 1) { overflow(); return; }",
        "explain": "لو الـ top وصل لآخر خانة يبقى مفيش مكان، فنبلّغ بـ overflow ونخرج."
      },
      {
        "code": "  arr[++top] = x;",
        "explain": "نزوّد top واحد الأول، وبعدين نحط x في المكان الجديد."
      },
      {
        "code": "}",
        "explain": ""
      }
    ],
    "2": [
      {
        "code": "int pop() {",
        "explain": "function مش بتاخد حاجة، وبترجّع العنصر اللي شالته."
      },
      {
        "code": "  if (top == -1) { underflow(); return -1; }",
        "explain": "لو top بيساوي -1 يبقى الـ stack فاضي، فنبلّغ بـ underflow ونرجّع -1."
      },
      {
        "code": "  return arr[top--];",
        "explain": "نرجّع العنصر اللي فوق، وبعدها ننقّص top واحد."
      },
      {
        "code": "}",
        "explain": ""
      }
    ]
  }
};
// The lecture's own sentence, its meaning, and the step's words: [text, meaning, [[term, meaning]]]
const ENGLISH = {
  "stack:0": [
    ["A stack is a linear data structure that follows the LIFO principle: Last In, First Out.", "الـ stack طريقة لترتيب البيانات ورا بعض، وماشية بقاعدة: آخر حاجة دخلت هي أول حاجة تخرج.", [["linear", "ورا بعض في صف واحد"], ["principle", "قاعدة أو مبدأ"]]],
    ["push(x) adds x to the top, pop() removes and returns the top element", "push بتحط x فوق خالص، و pop بتشيل العنصر اللي فوق وترجّعهولك.", [["removes", "بتشيل"], ["returns", "بترجّع القيمة"]]],
    ["All of them run in O(1) time.", "كلهم بياخدوا وقت ثابت، مهما كان عدد العناصر.", [["run in", "بتاخد وقت قد إيه"]]],
  ],
  "stack:1": [
    ["A stack can be implemented with an array and an integer top that stores the index of the top element.", "ممكن نبني الـ stack بـ array ومعاها رقم صحيح اسمه top، شايل مكان العنصر اللي فوق.", [["implemented", "اتنفّذ أو اتبنى بالكود"], ["index", "رقم المكان"]]],
    ["if top == capacity - 1 the stack is full (overflow)", "لو top وصل لآخر مكان، يبقى الـ stack مليان، ودي حالة اسمها overflow.", [["capacity", "أقصى عدد عناصر"], ["overflow", "بتضيف وهو مليان"]]],
    ["if top == -1 the stack is empty (underflow)", "لو top بيساوي -1 يبقى الـ stack فاضي، ولو شلت منه تبقى underflow.", [["underflow", "بتشيل وهو فاضي"]]],
  ],
  "stack:2": [
    ["push every opening bracket, and on every closing bracket pop and check it matches", "كل قوس بيفتح حطه في الـ stack، وكل قوس بيقفل شيل اللي فوق وشوف هو من نفس النوع ولا لأ.", [["bracket", "قوس"], ["matches", "نفس النوع"]]],
    ["The expression is balanced if every closing bracket matched and the stack is empty at the end.", "الأقواس تبقى متوازنة لو كل قوس بيقفل لقى شريكه، والـ stack فضي في الآخر.", [["balanced", "متوازن"]]],
    ["Stacks are also used for undo in editors, the function call stack, and converting infix expressions to postfix.", "وبنستخدمه كمان في زرار التراجع، وفي ترتيب استدعاء الـ functions، وفي تحويل infix لـ postfix.", [["undo", "تراجع عن آخر حاجة"], ["converting", "تحويل"]]],
  ],
  "queue:0": [
    ["A queue is a linear data structure that follows FIFO: First In, First Out.", "الـ queue بيانات ورا بعض، واللي يدخل الأول يخرج الأول.", [["queue", "طابور"]]],
    ["Elements are added at the rear with enqueue(x) and removed from the front with dequeue().", "العناصر بتتضاف من ورا بـ enqueue، وبتتشال من قدام بـ dequeue.", [["rear", "الآخر، من ورا"], ["front", "الأول، من قدام"]]],
  ],
  "queue:1": [
    ["In an array queue, dequeue leaves empty cells at the start.", "في الـ queue اللي معمول بـ array، كل dequeue بيسيب خانات فاضية في الأول.", [["cells", "خانات"]]],
    ["The queue is full when (rear + 1) % capacity == front.", "الـ queue يبقى مليان لما المكان اللي بعد rear يطلع هو نفسه front.", [["circular", "دايري، بيلف ويرجع للأول"]]],
  ],
};
const englishOf = (key, i) => { const e = ENGLISH[key]?.[i]; return e ? { en: { text: e[0], ar: e[1] }, terms: e[2].map(([en, ar]) => ({ en, ar })) } : {}; };
const withDetail = (key) => ({ ...LESSONS[key], v: 3, steps: LESSONS[key].steps.map((s, i) => ({ ...s, ...englishOf(key, i), example: EXAMPLES[key]?.[i] ?? null, code_lines: CODE_LINES[key]?.[i] ?? null })) });

const SUMMARIES = {
  stack: [
    { title: "الـ Stack وعملياته", page_from: 1, page_to: 4,
      points: ["الـ stack بيمشي بـ LIFO، يعني آخر عنصر يدخل هو أول عنصر يطلع.", "push بتحط فوق، و pop بتشيل اللي فوق، و peek بتبص عليه من غير ما تشيله.", "كل العمليات دي بتاخد O(1)."],
      terms: [{ term: "LIFO", meaning: "Last In, First Out: آخر واحد يدخل أول واحد يطلع" }, { term: "peek", meaning: "بترجع العنصر اللي فوق من غير ما تشيله" }],
      exam: ["تتبّع سلسلة push و pop وقول إيه اللي فاضل"] },
    { title: "التنفيذ بالـ Array", page_from: 5, page_to: 8,
      points: ["بنستخدم array ومتغير top بيبدأ من -1.", "لو top وصل لـ capacity - 1 والـ push اتعمل، ده overflow.", "لو top بيساوي -1 والـ pop اتعمل، ده underflow."],
      terms: [{ term: "overflow", meaning: "محاولة push والـ stack مليان" }, { term: "underflow", meaning: "محاولة pop والـ stack فاضي" }],
      exam: ["اكتب push و pop بالـ array"] },
    { title: "الاستخدامات", page_from: 9, page_to: 12,
      points: ["فحص توازن الأقواس: push للقوس المفتوح، و pop ومقارنة عند القوس المقفول.", "الـ expression متوازنة لو كل الأقواس اتقفلت صح والـ stack فضي في الآخر.", "الـ stack بيتستخدم كمان في الـ undo والـ call stack وتحويل infix لـ postfix."],
      terms: [{ term: "balanced", meaning: "كل قوس مفتوح ليه قوس مقفول من نفس النوع وبالترتيب" }],
      exam: ["هل الـ expression دي متوازنة؟ وضّح بالـ stack"] },
  ],
  queue: [
    { title: "الـ Queue", page_from: 1, page_to: 5,
      points: ["الـ queue بيمشي بـ FIFO، يعني أول عنصر يدخل هو أول عنصر يطلع.", "enqueue بتضيف في الآخر، و dequeue بتشيل من الأول."],
      terms: [{ term: "FIFO", meaning: "First In, First Out: أول واحد يدخل أول واحد يطلع" }], exam: ["قارن بين stack و queue"] },
    { title: "Circular Queue", page_from: 6, page_to: 10,
      points: ["الـ circular queue بيرجع يستخدم الخانات اللي فضيت في أول الـ array.", "اللف بيتعمل بـ (rear + 1) % capacity.", "الـ queue بيبقى مليان لما (rear + 1) % capacity يساوي front."],
      terms: [{ term: "circular queue", meaning: "queue بيلف على الـ array من الآخر للأول" }], exam: ["احسب مكان الـ rear بعد كذا enqueue"] },
  ],
};

/** Fills the in-memory demo store with the guest's ready-made world. */
export function seedGuest(demo, uid) {
  const now = new Date().toISOString();
  demo.user = { id: uid(), email: "guest@mo3ed.demo", created_at: now, guest: true };
  demo.profile = { id: demo.user.id, full_name: "ضيف", university: "جامعة سوهاج", faculty: "حاسبات ومعلومات", study_year: 2, avatar_path: null, phone: "01000000000" };
  const subjectId = uid();
  demo.subjects.push({ id: subjectId, name: "Data Structures", kind: "code", paid_until: termEnd(), access_plan: "term", created_at: now });
  const docs = [["stack", "Lecture 3: Stacks", STACK_SECTIONS], ["queue", "Lecture 4: Queues", QUEUE_SECTIONS]];
  const ids = {};
  for (const [key, title, sections] of docs) {
    const id = (ids[key] = uid());
    demo.docs.push({ id, subject_id: subjectId, course_id: null, title, page_count: sections[sections.length - 1].page_to, weak_pages: [], created_at: now });
    for (const s of sections) {
      const sid = uid();
      demo.sections.push({ ...s, id: sid, document_id: id });
      demo.lessons[sid] = withDetail(`${key}:${s.idx}`);
      const sample = SAMPLE_ANSWERS[`${key}:${s.idx}`];   // so "مستواك" has something to show
      if (sample) for (const [kind, n] of Object.entries(sample)) for (let i = 0; i < n; i++) (demo.events ??= []).push({ section_id: sid, kind });
    }
    demo.guestSummaries = { ...demo.guestSummaries, [id]: SUMMARIES[key] };
  }
  // A midterm in 6 days with a plan the coach "already made".
  const aId = uid();
  demo.assessments.push({ id: aId, subject_id: subjectId, course_id: null, kind: "midterm", title: "ميدترم Data Structures", due_date: cairoDay(6),
    document_ids: [], scope_note: "الميد على Stacks و Queues، وركّزوا على balanced parentheses" });
  const task = (d, kind, title, minutes, doc = null, idx = null, detail = "") =>
    demo.tasks.push({ id: uid(), assessment_id: aId, day: cairoDay(d), kind, title, detail, document_id: doc && ids[doc], section_idx: idx, minutes, status: d === 0 && kind === "study" ? "done" : "todo", sort: demo.tasks.length });
  task(0, "study", "ذاكر الـ Stack وعملياته", 30, "stack", 0);
  task(0, "practice", "حل أسئلة تتبّع push و pop", 20, "stack", 0);
  task(1, "weakness", "ركّز على balanced parentheses", 30, "stack", 2, "الدكتور قال عليها، ونتيجتك فيها 40%");
  task(1, "practice", "حل 3 expressions وقول متوازنة ولا لأ", 20, "stack", 2);
  task(2, "study", "ذاكر Stack بالـ Array", 30, "stack", 1);
  task(2, "review", "مراجعة سريعة: balanced parentheses", 10, "stack", 2);
  task(3, "study", "ذاكر الـ Queue", 25, "queue", 0);
  task(3, "practice", "حل أسئلة على enqueue و dequeue", 20, "queue", 0);
  task(4, "study", "ذاكر Circular Queue", 30, "queue", 1);
  task(4, "review", "مراجعة سريعة: Stack بالـ Array", 15, "stack", 1);
  task(5, "mock", "امتحان تجريبي شامل", 45, null, null, "أسئلة من المحاضرتين في وقت محدد");
  demo.summaries[aId] = { strategy: "هنبدأ بالـ Stack لأنه أكبر جزء، ونركّز بدري على balanced parentheses لأن الدكتور قال عليها ونتيجتك فيها ضعيفة. بعد كل جزء أسئلة، وقبل الامتحان بيوم امتحان تجريبي.",
    focus: ["balanced parentheses", "Circular Queue"], weak: ["Applications (Stacks) — 40%"], missing: [], mode: "agent", steps: ["get_assessment", "get_weak_spots", "save_plan"], minutes_per_day: 60 };
  return { subjectId };
}

export const GUEST_ANSWER = "ده وضع الضيف، فالإجابة هنا ثابتة. في النسخة الحقيقية مُعيد بيرد على سؤالك من المحاضرة نفسها بالمصري، وبيقولك الإجابة في صفحة كام.";

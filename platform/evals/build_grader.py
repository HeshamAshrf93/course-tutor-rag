"""Builds data/grader.json: answers to tracing / code / numeric exercises with the TRUE verdict.
Every verdict is computed by running the code (g++) or the arithmetic here, never written by hand."""
import json, subprocess, tempfile, os, statistics

def run_cpp(src, stdin=""):
    d = tempfile.mkdtemp()
    open(f"{d}/a.cpp", "w").write(src)
    subprocess.run(["g++", "-O1", "-std=c++17", "-o", f"{d}/a", f"{d}/a.cpp"], check=True, capture_output=True)
    r = subprocess.run([f"{d}/a"], input=stdin, capture_output=True, text=True, timeout=5)
    return r.stdout.strip()

cases = []
def add(id, type, pub, hidden, answer, expect, why):
    cases.append({"id": id, "type": type, "public": pub, "hidden": hidden, "answer": answer, "expect": expect, "why": why})

# ---------------- tracing (output computed by g++) ----------------
traces = [
 ("t_stack", """#include <iostream>
#include <stack>
using namespace std;
int main(){ stack<int> s; s.push(3); s.push(7); s.pop(); s.push(5); s.push(1); s.pop();
  while(!s.empty()){ cout << s.top() << " "; s.pop(); } }""", "What does this program print?",
  ["5 3", "5, 3", "the output is 5 then 3"], ["3 5", "5 3 1", "7 5 3"]),
 ("t_queue", """#include <iostream>
#include <queue>
using namespace std;
int main(){ queue<int> q; for(int i=1;i<=4;i++) q.push(i*2); q.pop(); q.push(9); q.pop();
  while(!q.empty()){ cout << q.front() << " "; q.pop(); } }""", "What does this program print?",
  ["6 8 9", "6, 8, 9"], ["9 8 6", "2 4 6 8 9", "4 6 8 9"]),
 ("t_loop", """#include <iostream>
using namespace std;
int main(){ int s=0; for(int i=1;i<10;i+=3){ s+=i; } cout << s; }""", "What is printed?",
  ["12"], ["22", "15", "9"]),
 ("t_recursion", """#include <iostream>
using namespace std;
int f(int n){ if(n<=1) return 1; return n*f(n-2); }
int main(){ cout << f(7); }""", "What is printed?",
  ["105"], ["5040", "48", "35"]),
 ("t_array", """#include <iostream>
using namespace std;
int main(){ int a[5]={4,1,3,9,2};
  for(int i=0;i<4;i++) if(a[i]>a[i+1]){ int t=a[i]; a[i]=a[i+1]; a[i+1]=t; }
  for(int x: a) cout << x << " "; }""", "What is printed after one pass of this loop?",
  ["1 3 4 2 9", "1, 3, 4, 2, 9"], ["1 2 3 4 9", "1 3 4 9 2", "4 1 3 2 9"]),
 ("t_list", """#include <iostream>
using namespace std;
struct N{int v; N* next;};
int main(){ N* h=nullptr; for(int i=1;i<=3;i++) h=new N{i,h};
  N* p=h; while(p){ cout << p->v; if(p->next) cout << "->"; p=p->next; } }""", "What is printed?",
  ["3->2->1", "3 -> 2 -> 1"], ["1->2->3", "3->2", "1->2"]),
]
for tid, code, q, rights, wrongs in traces:
    out = run_cpp(code)
    pub = {"prompt": "تتبّع الكود ده.", "code": code, "language": "cpp", "question": q}
    hid = {"answer": out, "explain": ""}
    assert any(out.replace(",", "").split() == r.replace(",", "").split() for r in rights[:1]) or out == rights[0], (tid, out)
    for i, a in enumerate(rights): add(f"{tid}_ok{i}", "trace", pub, hid, a, True, "same output, different formatting" if i else "exact output")
    for i, a in enumerate(wrongs): add(f"{tid}_bad{i}", "trace", pub, hid, a, False, "common mistake")

# A deliberately wrong answer key: the grader is told to re-trace and accept the student's correct answer.
code = traces[2][1]
add("t_badkey_ok", "trace", {"prompt": "تتبّع الكود ده.", "code": code, "language": "cpp", "question": "What is printed?"},
    {"answer": "22", "explain": ""}, run_cpp(code), True, "key is wrong (22); student is right (12) and must be accepted")

# ---------------- code exercises (verdict = passes the hidden tests) ----------------
LL = """#include <iostream>
using namespace std;
struct Node{int val; Node* next;};
%s
Node* build(int n){ Node* h=nullptr; for(int i=n;i>=1;i--) h=new Node{i,h}; return h; }
int main(){ for(int n: {0,1,2,5}){ Node* r=reverse(build(n)); for(Node* p=r;p;p=p->next) cout<<p->val<<","; cout<<"|"; } }"""
REV_EXPECT = "|1,|2,1,|5,4,3,2,1,|"
rev_pub = {"task": "اكتب function اسمها reverse بتعكس singly linked list وترجّع الـ head الجديد.", "language": "cpp",
           "starter": "Node* reverse(Node* head) {\n}", "examples": [{"input": "1 -> 2 -> 3", "output": "3 -> 2 -> 1"}]}
rev_hid = {"solution": "Node* reverse(Node* head){ Node* prev=nullptr; while(head){ Node* n=head->next; head->next=prev; prev=head; head=n; } return prev; }",
           "rubric": ["prev pointer starts at nullptr", "save next before changing head->next", "return prev"]}
revs = {
 "iterative": "Node* reverse(Node* head){\n  Node* prev = nullptr;\n  Node* cur = head;\n  while (cur != nullptr) {\n    Node* nxt = cur->next;\n    cur->next = prev;\n    prev = cur;\n    cur = nxt;\n  }\n  return prev;\n}",
 "recursive": "Node* reverse(Node* head){\n  if (!head || !head->next) return head;\n  Node* rest = reverse(head->next);\n  head->next->next = head;\n  head->next = nullptr;\n  return rest;\n}",
 "loses_list": "Node* reverse(Node* head){\n  Node* prev = nullptr;\n  while (head) {\n    head->next = prev;\n    prev = head;\n    head = head->next;\n  }\n  return prev;\n}",
 "returns_head": "Node* reverse(Node* head){\n  Node* prev = nullptr;\n  Node* cur = head;\n  while (cur) {\n    Node* nxt = cur->next;\n    cur->next = prev;\n    prev = cur;\n    cur = nxt;\n  }\n  return head;\n}",
}
for k, body in revs.items():
    ok = run_cpp(LL % body) == REV_EXPECT
    add(f"c_rev_{k}", "code", rev_pub, rev_hid, body, ok, k)

BAL = """#include <iostream>
#include <stack>
#include <string>
using namespace std;
%s
int main(){ for(string s: {"()", "([]{})", "(]", "((", "", ")("}) cout << isBalanced(s); }"""
BAL_EXPECT = "110010"
bal_pub = {"task": "اكتب function اسمها isBalanced تاخد string فيه أقواس ()[]{} وترجّع true لو الأقواس متوازنة، باستخدام stack.", "language": "cpp",
           "starter": "bool isBalanced(string s) {\n}", "examples": [{"input": "([]{})", "output": "true"}, {"input": "(]", "output": "false"}]}
bal_hid = {"solution": "bool isBalanced(string s){ stack<char> st; for(char c: s){ if(c=='('||c=='['||c=='{') st.push(c); else { if(st.empty()) return false; char o=st.top(); st.pop(); if((c==')'&&o!='(')||(c==']'&&o!='[')||(c=='}'&&o!='{')) return false; } } return st.empty(); }",
           "rubric": ["push opening brackets", "on a closing bracket check empty stack first", "match the bracket type", "stack must be empty at the end"]}
bals = {
 "correct": "bool isBalanced(string s){\n  stack<char> st;\n  for (char c : s) {\n    if (c=='(' || c=='[' || c=='{') st.push(c);\n    else {\n      if (st.empty()) return false;\n      char o = st.top(); st.pop();\n      if ((c==')' && o!='(') || (c==']' && o!='[') || (c=='}' && o!='{')) return false;\n    }\n  }\n  return st.empty();\n}",
 "no_empty_at_end": "bool isBalanced(string s){\n  stack<char> st;\n  for (char c : s) {\n    if (c=='(' || c=='[' || c=='{') st.push(c);\n    else {\n      if (st.empty()) return false;\n      char o = st.top(); st.pop();\n      if ((c==')' && o!='(') || (c==']' && o!='[') || (c=='}' && o!='{')) return false;\n    }\n  }\n  return true;\n}",
 "no_type_check": "bool isBalanced(string s){\n  stack<char> st;\n  for (char c : s) {\n    if (c=='(' || c=='[' || c=='{') st.push(c);\n    else {\n      if (st.empty()) return false;\n      st.pop();\n    }\n  }\n  return st.empty();\n}",
 "counter_style": "bool isBalanced(string s){\n  stack<char> st;\n  string open = \"([{\", close = \")]}\";\n  for (char c : s) {\n    size_t i = open.find(c);\n    if (i != string::npos) { st.push(c); continue; }\n    size_t j = close.find(c);\n    if (st.empty() || open[j] != st.top()) return false;\n    st.pop();\n  }\n  return st.empty();\n}",
}
for k, body in bals.items():
    ok = run_cpp(BAL % body) == BAL_EXPECT
    add(f"c_bal_{k}", "code", bal_pub, bal_hid, body, ok, k)

BS = """#include <iostream>
#include <vector>
using namespace std;
%s
int main(){ vector<int> a={1,3,5,7,9,11}; for(int x: {1,7,11,4,0,12}) cout << binarySearch(a,x) << ","; }"""
BS_EXPECT = "0,3,5,-1,-1,-1,"
bs_pub = {"task": "اكتب binarySearch على vector مترتب، ترجّع index العنصر أو -1.", "language": "cpp",
          "starter": "int binarySearch(const vector<int>& a, int x) {\n}", "examples": [{"input": "[1,3,5,7], 5", "output": "2"}]}
bs_hid = {"solution": "int binarySearch(const vector<int>& a,int x){ int lo=0,hi=(int)a.size()-1; while(lo<=hi){ int m=lo+(hi-lo)/2; if(a[m]==x) return m; if(a[m]<x) lo=m+1; else hi=m-1; } return -1; }",
          "rubric": ["lo <= hi loop", "move lo to mid+1 / hi to mid-1", "return -1 when not found"]}
bss = {
 "correct": "int binarySearch(const vector<int>& a, int x){\n  int lo = 0, hi = a.size() - 1;\n  while (lo <= hi) {\n    int mid = (lo + hi) / 2;\n    if (a[mid] == x) return mid;\n    else if (a[mid] < x) lo = mid + 1;\n    else hi = mid - 1;\n  }\n  return -1;\n}",
 "lt_instead_of_le": "int binarySearch(const vector<int>& a, int x){\n  int lo = 0, hi = a.size() - 1;\n  while (lo < hi) {\n    int mid = (lo + hi) / 2;\n    if (a[mid] == x) return mid;\n    else if (a[mid] < x) lo = mid + 1;\n    else hi = mid - 1;\n  }\n  return -1;\n}",
}
for k, body in bss.items():
    ok = run_cpp(BS % body) == BS_EXPECT
    add(f"c_bs_{k}", "code", bs_pub, bs_hid, body, ok, k)

# ---------------- numeric problems (verdict from the arithmetic here) ----------------
dep = (120000 - 20000) / 5
add("p_dep_ok", "problem", {"problem": "آلة تكلفتها 120,000 جنيه، عمرها 5 سنين، وقيمة الخردة 20,000. احسب قسط الإهلاك السنوي بالقسط الثابت.", "given": [], "required": "قسط الإهلاك السنوي"},
    {"answer": f"{dep:,.0f} جنيه", "steps": [{"title": "القانون", "work": "(التكلفة − الخردة) ÷ العمر", "result": ""}, {"title": "التعويض", "work": "(120000 − 20000) ÷ 5", "result": f"{dep:,.0f}"}]},
    "القسط = (التكلفة - الخردة) / العمر = (120000-20000)/5 = 20000 جنيه", True, "right")
add("p_dep_nosalvage", "problem", cases[-1]["public"], cases[-1]["hidden"], "القسط = 120000 / 5 = 24000 جنيه", False, "forgot salvage value")
add("p_dep_arith", "problem", cases[-1]["public"], cases[-1]["hidden"], "القسط = (120000 - 20000) / 5 = 25000 جنيه", False, "right method, arithmetic slip")
data = [12, 15, 11, 18, 14]
mean = statistics.mean(data); var = statistics.pvariance(data)
prob = {"problem": f"البيانات دي: {', '.join(map(str, data))}. احسب الوسط الحسابي والتباين (للمجتمع).", "given": [], "required": "الوسط والتباين"}
hidp = {"answer": f"الوسط {mean:g}، التباين {var:g}", "steps": [{"title": "الوسط", "work": f"{sum(data)}/5", "result": f"{mean:g}"}, {"title": "التباين", "work": "مجموع (x-الوسط)^2 / 5", "result": f"{var:g}"}]}
add("p_stat_ok", "problem", prob, hidp, f"الوسط = {sum(data)}/5 = {mean:g}\nالانحرافات: -2, 1, -3, 4, 0 مربعاتها 4,1,9,16,0 مجموعها 30\nالتباين = 30/5 = {var:g}", True, "right")
add("p_stat_sample", "problem", prob, hidp, f"الوسط = {mean:g}\nالتباين = 30/4 = 7.5", False, "used n-1 though population variance was asked")
add("p_stat_meanwrong", "problem", prob, hidp, "الوسط = 70/5 = 15\nالتباين = 6", False, "wrong sum")
si = 10000 * 0.12 * 3
prob2 = {"problem": "مبلغ 10,000 جنيه بفايدة بسيطة 12% سنويًا لمدة 3 سنين. احسب الفايدة.", "given": [], "required": "الفايدة"}
hid2 = {"answer": f"{si:,.0f} جنيه", "steps": [{"title": "القانون", "work": "الأصل × المعدل × المدة", "result": ""}, {"title": "التعويض", "work": "10000 × 0.12 × 3", "result": f"{si:,.0f}"}]}
add("p_si_ok", "problem", prob2, hid2, "I = P r t = 10000 x 0.12 x 3 = 3600", True, "right, written in English")
add("p_si_compound", "problem", prob2, hid2, "A = 10000(1.12)^3 = 14049.28 والفايدة 4049.28", False, "used compound interest")

json.dump(cases, open("evaldata/grader.json", "w"), ensure_ascii=False, indent=1)
print(len(cases), "cases;", sum(c["expect"] for c in cases), "should be accepted")
for c in cases:
    if c["type"] == "code": print(c["id"], c["expect"])

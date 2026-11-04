// Mentoria Medicina Exam Bundles
// Edit the BUNDLES array below to add your own exam packages and MCQs.

const BUNDLES = [
  {
    id: "cell-injury", title: "Cell Injury & Adaptation", subject: "Pathology",
    description: "Cell injury, necrosis and apoptosis", questions: [
      {q:"Which of the following is a feature of reversible cell injury?", options:["Cell swelling","Nuclear fragmentation","Membrane rupture","Lysosomal dissolution"], answer:0, explanation:"Cell swelling is an early and commonly reversible change caused by failure of energy-dependent ion pumps."},
      {q:"The most common cause of cellular injury is:", options:["Hypoxia","Genetic mutation","Nutritional excess","Immune reaction"], answer:0, explanation:"Hypoxia is a major cause of cell injury because it reduces oxidative phosphorylation and ATP production."},
      {q:"Which type of necrosis is typically seen in myocardial infarction?", options:["Liquefactive","Coagulative","Caseous","Fat"], answer:1, explanation:"Coagulative necrosis is typical of ischemic injury in most solid organs, including the heart."},
      {q:"Apoptosis is best described as:", options:["Uncontrolled cell destruction","Programmed cell death","Always associated with inflammation","A bacterial infection"], answer:1, explanation:"Apoptosis is regulated programmed cell death and usually does not cause significant inflammation."},
      {q:"Which enzyme group is important in apoptosis?", options:["Amylases","Caspases","Lipases only","Kinases only"], answer:1, explanation:"Caspases are proteases that execute the apoptotic process."}
    ]
  },
  {
    id: "inflammation", title: "Inflammation", subject: "Pathology",
    description: "Acute and chronic inflammation", questions: [
      {q:"Which cell is predominant in early acute inflammation?",options:["Lymphocyte","Neutrophil","Plasma cell","Fibroblast"],answer:1,explanation:"Neutrophils are usually the predominant cells in the early phase of acute inflammation."},
      {q:"The cardinal signs of inflammation include all except:",options:["Redness","Heat","Swelling","Cyanosis"],answer:3,explanation:"The classic signs are redness, heat, swelling, pain and loss of function."},
      {q:"Which mediator is strongly associated with pain in inflammation?",options:["Bradykinin","Albumin","Insulin","Hemoglobin"],answer:0,explanation:"Bradykinin contributes to pain and increased vascular permeability."},
      {q:"A key feature of chronic inflammation is:",options:["Only neutrophils","Mononuclear cell infiltration","No tissue destruction","Always short duration"],answer:1,explanation:"Chronic inflammation involves macrophages, lymphocytes and plasma cells, with tissue destruction and repair."},
      {q:"Histamine mainly causes:",options:["Vasodilation and increased permeability","Fibrosis only","Platelet production","Antibody destruction"],answer:0,explanation:"Histamine causes vasodilation and increases vascular permeability, especially in post-capillary venules."}
    ]
  },
  {
    id: "general-microbiology", title: "General Microbiology", subject: "Microbiology",
    description: "Basic concepts and bacterial structure", questions: [
      {q:"The bacterial cell wall mainly contains:",options:["Cellulose","Peptidoglycan","Chitin","Cholesterol"],answer:1,explanation:"Peptidoglycan is the major structural component of most bacterial cell walls."},
      {q:"Which method is commonly used to sterilize heat-sensitive liquids?",options:["Autoclaving","Filtration","Incineration","Boiling"],answer:1,explanation:"Membrane filtration can remove microorganisms from heat-sensitive liquids."},
      {q:"Gram-positive bacteria appear:",options:["Pink","Purple","Green","Colourless"],answer:1,explanation:"Gram-positive bacteria retain the crystal violet-iodine complex and appear purple."},
      {q:"Bacterial spores are primarily associated with:",options:["Bacillus and Clostridium","Neisseria","Mycoplasma","Chlamydia"],answer:0,explanation:"Some species of Bacillus and Clostridium form highly resistant endospores."},
      {q:"The usual shape of cocci is:",options:["Rod-shaped","Spiral","Spherical","Comma-shaped"],answer:2,explanation:"Cocci are spherical or approximately round bacteria."}
    ]
  }
];

const state = {
  student: null, bundle: null, index: 0, answers: {}, remaining: 20 * 60,
  timerId: null, history: [], lastResult: null
};

const $ = id => document.getElementById(id);
const screens = ["homeScreen","examScreen","resultScreen","reviewScreen","historyScreen"];

function showScreen(id){
  screens.forEach(screen => $(screen).classList.toggle("active", screen === id));
  window.scrollTo({top:0,behavior:"smooth"});
}
function toast(message){
  const el=$("toast"); el.textContent=message; el.classList.add("show");
  setTimeout(()=>el.classList.remove("show"),2100);
}
function renderBundles(){
  $("bundleList").innerHTML = BUNDLES.map((b,i)=>`
    <article class="bundle-card" data-id="${b.id}">
      <div class="bundle-art" style="background:${["#e5f8fc","#e9f9ee","#f2eafd"][i%3]}">${["🫀","🔬","🦠"][i%3]}</div>
      <h3>${b.title}</h3><p>${b.description}</p>
      <div class="bundle-meta"><span>${b.questions.length} Questions</span><span>${b.subject}</span></div>
    </article>`).join("");
  document.querySelectorAll(".bundle-card").forEach(card=>card.addEventListener("click",()=>startBundle(card.dataset.id)));
}
function openStudentModal(){
  if(state.student){$("welcomeName").textContent=state.student.name.split(" ")[0];return;}
  $("studentModal").classList.add("show");
}
$("studentForm").addEventListener("submit",e=>{
  e.preventDefault();
  const name=$("studentName").value.trim(), year=$("studentYear").value;
  if(!name||!year)return;
  state.student={name,year};
  $("welcomeName").textContent=name.split(" ")[0];
  $("studentModal").classList.remove("show");
  toast("Welcome, "+name.split(" ")[0]+"!");
});
function startBundle(id){
  if(!state.student){state.pendingBundle=id;$("studentModal").classList.add("show");return;}
  const bundle=BUNDLES.find(b=>b.id===id); if(!bundle)return;
  state.bundle=bundle;state.index=0;state.answers={};state.remaining=20*60;
  $("examTitle").textContent=bundle.title;$("examSubject").textContent=bundle.subject.toUpperCase();
  showScreen("examScreen");renderQuestion();startTimer();
}
$("studentForm").addEventListener("submit",()=>{
  if(state.pendingBundle){const id=state.pendingBundle;state.pendingBundle=null;setTimeout(()=>startBundle(id),0);}
});
function renderQuestion(){
  const q=state.bundle.questions[state.index],total=state.bundle.questions.length;
  $("questionCounter").textContent=`Question ${state.index+1} of ${total}`;
  $("questionNumber").textContent=`QUESTION ${String(state.index+1).padStart(2,"0")}`;
  $("answeredCounter").textContent=`${Object.keys(state.answers).length} answered`;
  $("progressFill").style.width=`${((state.index+1)/total)*100}%`;
  $("questionText").textContent=q.q;
  $("optionsList").innerHTML=q.options.map((option,i)=>`
    <button class="option ${state.answers[state.index]===i?"selected":""}" data-option="${i}">
      <span class="letter">${String.fromCharCode(65+i)}</span><span>${option}</span>
    </button>`).join("");
  document.querySelectorAll(".option").forEach(btn=>btn.addEventListener("click",()=>{
    state.answers[state.index]=Number(btn.dataset.option);renderQuestion();
  }));
  $("previousButton").disabled=state.index===0;
  $("previousButton").style.opacity=state.index===0?".45":"1";
  $("nextButton").textContent=state.index===total-1?"Finish":"Next question";
}
$("previousButton").addEventListener("click",()=>{if(state.index>0){state.index--;renderQuestion();}});
$("nextButton").addEventListener("click",()=>{
  if(state.index<state.bundle.questions.length-1){state.index++;renderQuestion();}
  else submitExam();
});
function startTimer(){
  clearInterval(state.timerId);updateTimer();
  state.timerId=setInterval(()=>{
    state.remaining--;updateTimer();
    if(state.remaining<=0){clearInterval(state.timerId);toast("Time is up. Your exam is being submitted.");submitExam();}
  },1000);
}
function updateTimer(){
  const m=Math.floor(state.remaining/60),s=state.remaining%60;
  $("timer").textContent=`${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
  if(state.remaining<=60)$("timer").style.color="#d94f59";
}
function submitExam(){
  if(!state.bundle)return;
  clearInterval(state.timerId);
  const qs=state.bundle.questions;
  const correct=qs.filter((q,i)=>state.answers[i]===q.answer).length;
  const answered=Object.keys(state.answers).length;
  const wrong=answered-correct,unanswered=qs.length-answered;
  const result={name:state.student.name,year:state.student.year,bundle:state.bundle.title,subject:state.bundle.subject,total:qs.length,correct,wrong,unanswered,percent:Math.round(correct/qs.length*100),answers:{...state.answers},questions:qs};
  state.lastResult=result;state.history.unshift(result);
  $("resultName").textContent=result.name.split(" ")[0];
  $("scorePercent").textContent=result.percent+"%";
  $("resultSummary").textContent=`${correct} out of ${qs.length} questions answered correctly`;
  $("totalStat").textContent=qs.length;$("correctStat").textContent=correct;
  $("wrongStat").textContent=wrong;$("unansweredStat").textContent=unanswered;
  showScreen("resultScreen");
}
$("submitButton").addEventListener("click",()=>{
  const unanswered=state.bundle.questions.length-Object.keys(state.answers).length;
  if(unanswered>0&&!confirm(`You have ${unanswered} unanswered question(s). Submit anyway?`))return;
  submitExam();
});
function renderReview(){
  const r=state.lastResult;if(!r)return;
  $("reviewList").innerHTML=r.questions.map((q,i)=>{
    const selected=r.answers[i],isCorrect=selected===q.answer;
    const selectedText=selected===undefined?"Not answered":q.options[selected];
    return `<article class="review-item">
      <p class="eyebrow">QUESTION ${String(i+1).padStart(2,"0")}</p><h3>${q.q}</h3>
      <div class="review-choice ${isCorrect?"correct-answer":"wrong-answer"}">Your answer: ${selectedText}</div>
      <div class="review-choice correct-answer">Correct answer: ${q.options[q.answer]}</div>
      <p class="explanation"><b>Explanation:</b> ${q.explanation}</p>
    </article>`;
  }).join("");
}
$("reviewButton").addEventListener("click",()=>{renderReview();showScreen("reviewScreen");});
function renderHistory(){
  $("historyList").innerHTML=state.history.length?state.history.map(r=>`
    <div class="history-item"><div><strong>${r.bundle}</strong><small>${r.name} • ${r.year}</small></div><div class="history-score">${r.percent}%</div></div>`).join(""):`<p class="result-subtitle">No completed exams on this device yet.</p>`;
}
function goHome(){clearInterval(state.timerId);showScreen("homeScreen");}
$("homeButton").addEventListener("click",goHome);$("reviewHomeButton").addEventListener("click",goHome);
$("backHome").addEventListener("click",()=>{if(confirm("Exit this exam? Your current answers will be lost.")){clearInterval(state.timerId);showScreen("homeScreen");}});
$("backResult").addEventListener("click",()=>showScreen("resultScreen"));
$("historyBack").addEventListener("click",()=>showScreen("homeScreen"));
$("myResultsButton").addEventListener("click",()=>{renderHistory();showScreen("historyScreen");});
$("examHistoryButton").addEventListener("click",()=>{renderHistory();showScreen("historyScreen");});
$("navResults").addEventListener("click",()=>{renderHistory();showScreen("historyScreen");});
$("navHome").addEventListener("click",goHome);
$("navExam").addEventListener("click",()=>startBundle(BUNDLES[0].id));
$("navProfile").addEventListener("click",()=>toast(state.student?`${state.student.name} • ${state.student.year}`:"Enter your name to continue"));
$("profileButton").addEventListener("click",()=>toast(state.student?`${state.student.name} • ${state.student.year}`:"Enter your name to continue"));
$("navMenu").addEventListener("click",()=>toast("Choose an exam bundle from the home screen."));
$("howButton").addEventListener("click",()=>alert("1. Enter your name and academic year.\\n2. Choose an exam bundle.\\n3. Answer the MCQs before time runs out.\\n4. Submit to see your score and explanations."));
$("allPackages").addEventListener("click",e=>{e.preventDefault();$("bundleList").scrollIntoView({behavior:"smooth"});});
document.querySelectorAll(".hero-card").forEach(card=>card.addEventListener("click",()=>startBundle(BUNDLES[0].id)));
renderBundles();
openStudentModal();

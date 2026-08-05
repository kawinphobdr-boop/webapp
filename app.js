const SUPABASE_URL = "https://dlnrhowujroqvtbcuvyg.supabase.co/rest/v1/";
const SUPABASE_KEY = "sb_publishable_BF9gHFrjv4HOTswAuyMYjw_p2rE345A";

const supabaseClient = supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
// ===================================================
// Financial Helper — app.js
// ระบบคำนวณเงินออมต่อวัน + จำแนกระดับความยาก + บันทึก/โหลดด้วย localStorage
// ===================================================

// ---------- ตัวแปรอ้างอิงถึง element ต่าง ๆ บนหน้าเว็บ ----------
const incomeInput = document.getElementById("income");
const goalAmountInput = document.getElementById("goalAmount");
const periodSelect = document.getElementById("period");
const goalNameInput = document.getElementById("goalName");

const calcBtn = document.getElementById("calcBtn");
const saveBtn = document.getElementById("saveBtn");
const clearBtn = document.getElementById("clearBtn");

const resultBox = document.getElementById("resultBox");
const resultLabel = document.getElementById("resultLabel");
const resultMain = document.getElementById("resultMain");
const resultDetail = document.getElementById("resultDetail");

const historyList = document.getElementById("historyList");
const historyEmpty = document.getElementById("historyEmpty");

const STORAGE_KEY = "financialHelper.history";

// เก็บผลลัพธ์ล่าสุดที่คำนวณได้ไว้ใช้ตอนกดปุ่ม "บันทึก"
let lastResult = null;

// ---------- ฟังก์ชันคำนวณหลัก ----------
function calculateSavings() {
  const income = parseFloat(incomeInput.value);
  const goalAmount = parseFloat(goalAmountInput.value);
  const days = parseInt(periodSelect.value, 10);

  // ตรวจสอบความถูกต้องของข้อมูลก่อนคำนวณ
  if (isNaN(income) || isNaN(goalAmount) || income <= 0 || goalAmount <= 0) {
    showResult({
      status: "danger",
      label: "ข้อมูลไม่ครบ",
      main: "กรุณากรอกรายได้และเป้าหมายเป็นตัวเลขที่มากกว่า 0",
      detail: "",
    });
    lastResult = null;
    return;
  }

  // เงินที่ต้องออมต่อวัน = เป้าหมาย / จำนวนวัน
  const perDay = goalAmount / days;

  // สัดส่วนของเงินออมต่อวัน เทียบกับรายได้ต่อวัน (สมมติเดือนละ 30 วัน)
  const incomePerDay = income / 30;
  const ratio = perDay / incomePerDay; // สัดส่วนความหนักของเป้าหมาย

  // ---------- ใช้ if/else จำแนกระดับความยากของเป้าหมาย ----------
  let status, adviceTitle, adviceDetail;

  if (ratio <= 0.1) {
    status = "good";
    adviceTitle = "เป้าหมายนี้ง่ายมาก 🎉";
    adviceDetail = "ใช้สัดส่วนรายได้ต่อวันน้อยกว่า 10% ออมได้แบบสบาย ๆ ไม่กระทบการใช้จ่ายปกติ";
  } else if (ratio <= 0.3) {
    status = "warn";
    adviceTitle = "เป้าหมายนี้พอทำได้ ⚠️";
    adviceDetail = "ใช้สัดส่วนรายได้ต่อวันประมาณ 10-30% ลองลดรายจ่ายฟุ่มเฟือยเล็กน้อยเพื่อให้ออมได้ตามแผน";
  } else {
    status = "danger";
    adviceTitle = "เป้าหมายนี้ค่อนข้างหนัก 🚨";
    adviceDetail = "ใช้สัดส่วนรายได้ต่อวันเกิน 30% ลองขยายระยะเวลาออม หรือปรับลดเป้าหมายให้เหมาะสมขึ้น";
  }

  const goalName = goalNameInput.value.trim() || "เป้าหมายของฉัน";

  showResult({
    status,
    label: adviceTitle,
    main: `ต้องออมวันละประมาณ ${perDay.toFixed(2)} บาท`,
    detail: `${adviceDetail} (คิดเป็น ${(ratio * 100).toFixed(1)}% ของรายได้ต่อวัน)`,
  });

  // เก็บผลลัพธ์ล่าสุดไว้สำหรับตอนกดปุ่มบันทึก
  lastResult = {
    goalName,
    income,
    goalAmount,
    days,
    perDay: perDay.toFixed(2),
    status,
    savedAt: new Date().toLocaleString("th-TH"),
  };
}

// ---------- แสดงผลลัพธ์บนกล่อง result-box พร้อมเปลี่ยนสีตามสถานะ ----------
function showResult({ status, label, main, detail }) {
  resultBox.classList.remove("result-hidden", "status-good", "status-warn", "status-danger");
  resultBox.classList.add(`status-${status}`);

  resultLabel.textContent = label;
  resultMain.textContent = main;
  resultDetail.textContent = detail;
}

// ---------- บันทึกผลลัพธ์ล่าสุดลง localStorage ----------
async function saveResult() {
  if (!lastResult) {
    showResult({
      status: "danger",
      label: "ยังไม่มีผลลัพธ์",
      main: "กรุณากดปุ่ม \"คำนวณ\" ก่อนบันทึก",
      detail: "",
    });
    return;
  }

  const { error } = await supabaseClient
  .from("financial_history")
  .insert([{
    goal_name: lastResult.goalName,
    income: lastResult.income,
    goal_amount: lastResult.goalAmount,
    days: lastResult.days,
    per_day: Number(lastResult.perDay),
    status: lastResult.status
  }]);

if (error) {
  console.error(error);
  return;
}

alert("บันทึกสำเร็จ");
renderHistory();
}

// ---------- โหลดประวัติทั้งหมดจาก localStorage ----------
async function loadHistory() {
  const { data, error } = await supabaseClient
    .from("financial_history")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    return [];
  }

  return data;
}

// ---------- แสดงรายการประวัติบนหน้าเว็บ ----------
async function renderHistory() {
  const history = await loadHistory();

  // ล้างรายการเก่าออกก่อน (ยกเว้นข้อความ "ยังไม่มีข้อมูล")
  historyList.querySelectorAll(".history-item").forEach((el) => el.remove());

  if (history.length === 0) {
    historyEmpty.style.display = "block";
    return;
  }

  historyEmpty.style.display = "none";

  history.forEach((item) => {
    const li = document.createElement("li");
    li.className = "history-item";
    li.innerHTML = `
      <span class="h-title">${item.goalName}</span>
      <span class="h-detail">${item.perDay} บาท/วัน · ${item.days} วัน · ${item.savedAt}</span>
    `;
    historyList.appendChild(li);
  });
}

// ---------- ล้างประวัติทั้งหมด ----------
function clearHistory() {
  localStorage.removeItem(STORAGE_KEY);
  renderHistory();
}

// ---------- ผูก event ให้กับปุ่มต่าง ๆ ----------
calcBtn.addEventListener("click", calculateSavings);
saveBtn.addEventListener("click", saveResult);
clearBtn.addEventListener("click", clearHistory);

// ---------- โหลดประวัติทันทีที่เปิดหน้าเว็บ ----------
renderHistory();

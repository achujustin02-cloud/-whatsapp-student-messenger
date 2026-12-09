
pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

let students = [];
let queue = [];
let queueIndex = 0;

const $ = id => document.getElementById(id);

function cleanPhone(raw) {
  let value = raw.replace(/[^\d+]/g, "");

  if (value.startsWith("00")) {
    value = "+" + value.slice(2);
  }

  if (!value.startsWith("+")) return "";

  const digits = value.slice(1);

  if (!/^\d{8,15}$/.test(digits)) return "";

  return "+" + digits;
}

function renderStudents() {
  const table = $("studentTable");
  table.innerHTML = "";

  if (students.length === 0) {
    table.innerHTML =
      '<tr><td colspan="5">No students added yet.</td></tr>';
  }

  students.forEach((student, index) => {
    const row = document.createElement("tr");

    const selectCell = document.createElement("td");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = student.selected;
    checkbox.addEventListener("change", () => {
      student.selected = checkbox.checked;
      updateCount();
    });
    selectCell.appendChild(checkbox);

    const nameCell = document.createElement("td");
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = student.name;
    nameInput.placeholder = "Student name";
    nameInput.addEventListener("input", () => {
      student.name = nameInput.value;
    });
    nameCell.appendChild(nameInput);

    const phoneCell = document.createElement("td");
    const phoneInput = document.createElement("input");
    phoneInput.type = "text";
    phoneInput.value = student.phone;
    phoneInput.placeholder = "+992...";
    phoneInput.addEventListener("change", () => {
      student.phone = cleanPhone(phoneInput.value) || phoneInput.value.trim();
      phoneInput.value = student.phone;
      updateCount();
    });
    phoneCell.appendChild(phoneInput);

    const statusCell = document.createElement("td");
    statusCell.textContent = student.status;

    const deleteCell = document.createElement("td");
    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.className = "danger";
    deleteButton.addEventListener("click", () => {
      students.splice(index, 1);
      renderStudents();
    });
    deleteCell.appendChild(deleteButton);

    row.append(selectCell, nameCell, phoneCell, statusCell, deleteCell);
    table.appendChild(row);
  });

  updateCount();
}

function updateCount() {
  const selected = students.filter(s => s.selected).length;
  $("studentCount").textContent =
    `${students.length} students | ${selected} selected`;
}

function addStudent(name = "", phone = "") {
  students.push({
    name,
    phone,
    selected: true,
    status: "Pending"
  });
  renderStudents();
}

$("addBtn").addEventListener("click", () => addStudent());

$("selectAllBtn").addEventListener("click", () => {
  students.forEach(s => s.selected = true);
  renderStudents();
});

$("deselectAllBtn").addEventListener("click", () => {
  students.forEach(s => s.selected = false);
  renderStudents();
});

$("removeDuplicatesBtn").addEventListener("click", () => {
  const seen = new Set();
  const before = students.length;

  students = students.filter(student => {
    const phone = cleanPhone(student.phone);
    if (!phone) return true;
    if (seen.has(phone)) return false;
    seen.add(phone);
    student.phone = phone;
    return true;
  });

  renderStudents();
  alert(`${before - students.length} duplicate(s) removed.`);
});

// Extract PDF text into lines using PDF.js
$("extractBtn").addEventListener("click", async () => {
  const file = $("pdfFile").files[0];

  if (!file) {
    alert("Please select a PDF file.");
    return;
  }

  $("extractStatus").textContent = "Reading PDF...";

  try {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({
      data: new Uint8Array(buffer)
    }).promise;

    const extracted = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      const lines = new Map();

      content.items.forEach(item => {
        if (!item.str || !item.str.trim()) return;

        const y = Math.round(item.transform[5] / 3) * 3;
        if (!lines.has(y)) lines.set(y, []);
        lines.get(y).push({
          x: item.transform[4],
          text: item.str
        });
      });

      const sortedLines = [...lines.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(([y, items]) => ({
          y,
          text: items
            .sort((a, b) => a.x - b.x)
            .map(item => item.text)
            .join(" ")
            .trim()
        }));

      for (let i = 0; i < sortedLines.length; i++) {
        const line = sortedLines[i].text;

        const matches = line.match(
          /(?:\+|00)\d[\d\s().-]{6,}\d/g
        );

        if (!matches) continue;

        matches.forEach(rawPhone => {
          const phone = cleanPhone(rawPhone);
          if (!phone) return;

          let name = line.replace(rawPhone, "")
            .replace(/[\s|,:;–—-]+/g, " ")
            .trim();

          // If the number is alone, use the previous line as a possible name.
          if (!name && i > 0) {
            const previous = sortedLines[i - 1].text;
            if (!/(?:\+|00)\d[\d\s().-]{6,}\d/.test(previous)) {
              name = previous;
            }
          }

          extracted.push({
            name: name || "Please enter name",
            phone,
            selected: true,
            status: "Pending"
          });
        });
      }
    }

    if (extracted.length === 0) {
      $("extractStatus").textContent =
        "No international phone numbers found. Check whether the PDF contains selectable text and numbers with country codes.";
      return;
    }

    students.push(...extracted);
    renderStudents();

    $("extractStatus").textContent =
      `${extracted.length} possible contact(s) extracted. Please review names and numbers.`;

  } catch (error) {
    console.error(error);
    $("extractStatus").textContent =
      "Could not read this PDF. Try another text-based PDF.";
  }
});

// Build sending queue
function buildQueue() {
  const message = $("message").value.trim();

  if (!message) {
    alert("Please enter a message first.");
    return false;
  }

  queue = students.filter(student =>
    student.selected &&
    cleanPhone(student.phone) &&
    student.status !== "Sent (manual)"
  );

  queueIndex = 0;

  if (queue.length === 0) {
    alert("No selected contacts with valid international numbers.");
    return false;
  }

  updateQueueStatus();
  return true;
}

function currentStudent() {
  return queue[queueIndex];
}

function updateQueueStatus() {
  if (!queue.length || queueIndex >= queue.length) {
    $("queueStatus").textContent = "Queue completed.";
    return;
  }

  const student = currentStudent();

  $("queueStatus").textContent =
    `Student ${queueIndex + 1} of ${queue.length}: ` +
    `${student.name} (${student.phone})`;
}

$("openWhatsAppBtn").addEventListener("click", () => {
  if (queue.length === 0 || queueIndex >= queue.length) {
    if (!buildQueue()) return;
  }

  const student = currentStudent();
  const phone = cleanPhone(student.phone);

  if (!phone) {
    alert("Invalid international phone number.");
    return;
  }

  const message = $("message").value.trim();
  const digits = phone.replace("+", "");
  const url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;

  window.open(url, "_blank");
});

$("markSentBtn").addEventListener("click", () => {
  if (!queue.length || queueIndex >= queue.length) {
    alert("Open the WhatsApp queue first.");
    return;
  }

  const student = currentStudent();
  student.status = "Sent (manual)";

  queueIndex++;
  renderStudents();
  updateQueueStatus();
});

$("skipBtn").addEventListener("click", () => {
  if (!queue.length || queueIndex >= queue.length) {
    alert("No active queue.");
    return;
  }

  queueIndex++;
  updateQueueStatus();
});

$("stopBtn").addEventListener("click", () => {
  queue = [];
  queueIndex = 0;
  $("queueStatus").textContent = "Sending stopped.";
});

$("exportBtn").addEventListener("click", () => {
  const rows = [
    ["Name", "Phone", "Status"],
    ...students.map(s => [s.name, s.phone, s.status])
  ];

  const csv = rows.map(row =>
    row.map(value =>
      '"' + String(value).replace(/"/g, '""') + '"'
    ).join(",")
  ).join("\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8"
  });

  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "mentoria-students.csv";
  link.click();
  URL.revokeObjectURL(link.href);
});
  

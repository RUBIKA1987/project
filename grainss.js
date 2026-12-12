
const KEY = "gramAgriStorageRecords_v3";
const $ = id => document.getElementById(id);

let records = [];

try {
  const saved = JSON.parse(localStorage.getItem(KEY) || "[]");
  if (Array.isArray(saved)) records = saved;
} catch (error) {
  console.error("Could not load saved records:", error);
}

const today = new Date();
const todayValue = new Date(
  today.getTime() - today.getTimezoneOffset() * 60000
).toISOString().slice(0, 10);

$("today").textContent = "📅 " + today.toLocaleDateString();
$("storageDate").value = todayValue;

const productImages = {
  Rice: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=220&q=80",
  Banana: "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=220&q=80",
  Turmeric: "https://commons.wikimedia.org/wiki/Special:FilePath/Turmeric%20rhizomes.jpg",
  Wheat: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=220&q=80",
  Maize: "https://images.unsplash.com/photo-1551754655-cd27e38d2076?auto=format&fit=crop&w=220&q=80"
};

function saveRecords() {
  localStorage.setItem(KEY, JSON.stringify(records));
}

function generateId() {
  return "GAS-" + Date.now();
}

function notice(message, type = "ok") {
  const n = $("notice");
  n.textContent = message;
  n.className = "notice " + type;

  setTimeout(() => {
    n.className = "notice";
  }, 4000);
}

function addCell(row, value) {
  const td = document.createElement("td");
  td.textContent = value;
  row.appendChild(td);
  return td;
}

function render() {
  const tbody = $("recordsTable");
  const search = $("search").value.trim().toLowerCase();

  tbody.innerHTML = "";

  const filtered = records.filter(r =>
    [r.name, r.code, r.crop, r.location, r.id]
      .some(value => String(value).toLowerCase().includes(search))
  );

  $("empty").style.display = filtered.length ? "none" : "block";

  filtered.forEach(record => {
    const row = document.createElement("tr");

    const imageCell = document.createElement("td");
    const img = document.createElement("img");
    img.className = "product-thumb";
    img.alt = record.crop;
    img.src = productImages[record.crop] || "";
    img.onerror = () => {
      img.onerror = null;
      imageCell.textContent = record.crop;
    };
    imageCell.appendChild(img);
    row.appendChild(imageCell);

    addCell(row, record.name);
    addCell(row, record.code);
    addCell(row, record.crop);
    addCell(row, Number(record.quantity).toLocaleString() + " kg");
    addCell(row, record.location);
    addCell(row, record.id);

    const action = addCell(row, "");
    const button = document.createElement("button");
    button.textContent = "Delete";
    button.className = "delete";
    button.type = "button";
    button.onclick = () => removeRecord(record.id);

    action.appendChild(button);
    tbody.appendChild(row);
  });

  // Update dashboard totals
  const total = records.reduce(
    (sum, r) => sum + Number(r.quantity), 0
  );

  $("totalStock").textContent = total.toLocaleString() + " kg";
  $("farmerCount").textContent =
    new Set(records.map(r => r.code.toLowerCase())).size;
  $("entryCount").textContent = records.length;
  $("cropCount").textContent =
    new Set(records.map(r => r.crop)).size;

  $("recordSummary").textContent =
    `Showing ${filtered.length} of ${records.length} records`;

  // Update crop-wise quantity summary
  const cropTotals = {};

  records.forEach(r => {
    cropTotals[r.crop] =
      (cropTotals[r.crop] || 0) + Number(r.quantity);
  });

  const summary = $("cropSummary");
  summary.innerHTML = "";

  if (Object.keys(cropTotals).length === 0) {
    summary.textContent = "No crops added yet.";
  } else {
    Object.entries(cropTotals).forEach(([crop, kg]) => {
      const item = document.createElement("div");
      item.className = "crop-item";

      const name = document.createElement("b");
      name.textContent = crop;

      const quantity = document.createElement("small");
      quantity.textContent = kg.toLocaleString() + " kg stored";

      item.append(name, quantity);
      summary.appendChild(item);
    });
  }
}

// Show or hide custom crop field
$("crop").addEventListener("change", () => {
  const isOther = $("crop").value === "Other";
  $("otherBox").style.display = isOther ? "block" : "none";
  $("otherCrop").required = isOther;
});

// ADD TO STORAGE
$("form").addEventListener("submit", event => {
  event.preventDefault();

  const name = $("farmerName").value.trim();
  const code = $("farmerCode").value.trim().toUpperCase();
  const crop = $("crop").value === "Other"
    ? $("otherCrop").value.trim()
    : $("crop").value;
  const quantity = Number($("quantity").value);
  const date = $("storageDate").value;
  const location = $("location").value.trim();

  if (!name || !code || !crop || !date || !location ||
      !Number.isFinite(quantity) || quantity <= 0) {
    notice("Please fill in all fields correctly.", "err");
    return;
  }

  const existing = records.find(
    r => r.code.toLowerCase() === code.toLowerCase()
  );

  if (existing && existing.name.toLowerCase() !== name.toLowerCase()) {
    notice("This Farmer ID belongs to another farmer.", "err");
    return;
  }

  const record = {
    id: generateId(),
    name,
    code,
    crop,
    quantity,
    date,
    location
  };

  records.unshift(record);

  try {
    saveRecords();
  } catch (error) {
    records.shift();
    notice("Unable to save. Please check browser storage.", "err");
    return;
  }

  render();

  $("form").reset();
  $("storageDate").value = todayValue;
  $("otherBox").style.display = "none";
  $("otherCrop").required = false;

  notice("Record added successfully! " + record.id);

  // Bring the newly saved record into view
  document.querySelector(".records-head")
    .scrollIntoView({ behavior: "smooth" });
});

// DELETE RECORD
function removeRecord(id) {
  if (!confirm("Are you sure you want to delete this record?")) {
    return;
  }

  records = records.filter(r => r.id !== id);
  saveRecords();
  render();

  notice("Storage record deleted successfully.");
}

// SEARCH RECORDS
$("search").addEventListener("input", render);

// CSV EXPORT
$("export").addEventListener("click", () => {
  if (!records.length) {
    notice("No records available to export.", "err");
    return;
  }

  const rows = [
    ["Storage ID", "Farmer", "Farmer ID", "Crop",
     "Quantity (kg)", "Date", "Location"],
    ...records.map(r => [
      r.id, r.name, r.code, r.crop,
      r.quantity, r.date, r.location
    ])
  ];

  const csv = rows.map(row =>
    row.map(value =>
      '"' + String(value).replace(/"/g, '""') + '"'
    ).join(",")
  ).join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "gram-agri-storage-records.csv";
  a.click();

  URL.revokeObjectURL(url);
});

// Load existing records when page opens
render();


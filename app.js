
/* =================================
   KONFIGURASI SUPABASE
================================= */

const SUPABASE_URL = "https://atlhxsxwlqmsryjcpeih.supabase.co";
const SUPABASE_KEY = "sb_publishable_gny0JcYQ0tpIaxKwam3n7g_nlGMSLSC";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

/* =================================
   ELEMEN HTML
================================= */

const authPage = document.getElementById("authPage");
const appPage = document.getElementById("appPage");

const authForm = document.getElementById("authForm");
const authButton = document.getElementById("authButton");
const authMessage = document.getElementById("authMessage");
const toggleAuth = document.getElementById("toggleAuth");

const transactionForm = document.getElementById("transactionForm");
const transactionMessage =
  document.getElementById("transactionMessage");

const transactionList =
  document.getElementById("transactionList");

const saveButton = document.getElementById("saveButton");
const cancelEdit = document.getElementById("cancelEdit");

let isRegister = false;
let currentUser = null;
let editingId = null;
let transactions = [];

/* =================================
   FORMAT RUPIAH
================================= */

function rupiah(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(value);
}

/* =================================
   LOGIN DAN REGISTER
================================= */

toggleAuth.addEventListener("click", () => {
  isRegister = !isRegister;

  authButton.textContent = isRegister ? "Daftar" : "Login";

  toggleAuth.textContent = isRegister
    ? "Login sekarang"
    : "Daftar sekarang";

  authMessage.textContent = "";
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  authButton.disabled = true;
  authButton.textContent = "Memproses...";
  authMessage.textContent = "";

  try {
    if (isRegister) {
      const { data, error } = await db.auth.signUp({
        email,
        password
      });

      if (error) throw error;

      if (data.session) {
        authMessage.textContent = "Pendaftaran berhasil!";
      } else {
        authMessage.textContent =
          "Pendaftaran berhasil. Silakan cek email untuk verifikasi.";
      }

    } else {
      const { error } = await db.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      authMessage.textContent = "Login berhasil!";
    }

  } catch (error) {
    authMessage.textContent = error.message;
  } finally {
    authButton.disabled = false;
    authButton.textContent = isRegister ? "Daftar" : "Login";
  }
});

/* =================================
   TAMPILKAN HALAMAN
================================= */

function showApp() {
  authPage.hidden = true;
  appPage.hidden = false;

  document.getElementById("date").value =
    new Date().toLocaleDateString("en-CA");

  loadTransactions();
}

function showLogin() {
  currentUser = null;
  transactions = [];
  editingId = null;

  authPage.hidden = false;
  appPage.hidden = true;

  transactionList.replaceChildren();

  document.getElementById("balance").textContent = rupiah(0);
  document.getElementById("income").textContent = rupiah(0);
  document.getElementById("expense").textContent = rupiah(0);

  authForm.reset();
}

/* =================================
   CEK SESSION LOGIN
================================= */

async function checkSession() {
  const { data, error } = await db.auth.getSession();

  if (error) {
    console.error(error.message);
    showLogin();
    return;
  }

  currentUser = data.session?.user || null;

  if (currentUser) {
    showApp();
  } else {
    showLogin();
  }
}

db.auth.onAuthStateChange((event, session) => {
  currentUser = session?.user || null;

  if (event === "SIGNED_IN" && currentUser) {
    showApp();
  }

  if (event === "SIGNED_OUT") {
    showLogin();
  }
});

/* =================================
   SIMPAN TRANSAKSI
================================= */

transactionForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentUser) return;

  const amount = Number(
    document.getElementById("amount").value
  );

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    transactionMessage.textContent =
      "Jumlah harus berupa angka rupiah positif.";
    return;
  }

  const record = {
    user_id: currentUser.id,
    type: document.getElementById("type").value,
    description: document.getElementById("description").value.trim(),
    category: document.getElementById("category").value,
    amount,
    transaction_date: document.getElementById("date").value
  };

  if (
    !record.description ||
    !record.transaction_date ||
    !["income", "expense"].includes(record.type)
  ) {
    transactionMessage.textContent =
      "Lengkapi semua data transaksi.";
    return;
  }

  saveButton.disabled = true;
  transactionMessage.textContent = "Menyimpan...";

  try {
    let result;

    if (editingId !== null) {
      result = await db
        .from("transactions")
        .update(record)
        .eq("id", editingId)
        .eq("user_id", currentUser.id);
    } else {
      result = await db
        .from("transactions")
        .insert(record);
    }

    if (result.error) throw result.error;

    transactionMessage.textContent =
      "Transaksi berhasil disimpan!";

    resetForm();
    await loadTransactions();

  } catch (error) {
    transactionMessage.textContent =
      "Gagal menyimpan: " + error.message;
  } finally {
    saveButton.disabled = false;
  }
});

/* =================================
   AMBIL DATA TRANSAKSI
================================= */

async function loadTransactions() {
  if (!currentUser) return;

  transactionList.replaceChildren();

  const { data, error } = await db
    .from("transactions")
    .select("*")
    .eq("user_id", currentUser.id)
    .order("transaction_date", { ascending: false })
    .order("id", { ascending: false });

  if (error) {
    transactionMessage.textContent =
      "Gagal mengambil data: " + error.message;
    return;
  }

  transactions = data || [];

  renderTransactions();
  updateSummary();
}

/* =================================
   TAMPILKAN RIWAYAT
================================= */

function renderTransactions() {
  transactionList.replaceChildren();

  if (transactions.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 6;
    cell.textContent = "Belum ada transaksi.";

    row.appendChild(cell);
    transactionList.appendChild(row);
    return;
  }

  transactions.forEach((item) => {
    const row = document.createElement("tr");

    function addCell(value, className = "") {
      const cell = document.createElement("td");
      cell.textContent = value;
      if (className) cell.className = className;
      row.appendChild(cell);
    }

    addCell(item.transaction_date);
    addCell(item.description);
    addCell(item.category);

    addCell(
      item.type === "income" ? "Pemasukan" : "Pengeluaran",
      item.type === "income" ? "income-text" : "expense-text"
    );

    addCell(
      (item.type === "income" ? "+" : "-") + rupiah(item.amount),
      item.type === "income" ? "income-text" : "expense-text"
    );

    const actionCell = document.createElement("td");

    const editButton = document.createElement("button");
    editButton.textContent = "Edit";
    editButton.className = "edit-button";
    editButton.addEventListener("click", () => editTransaction(item.id));

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Hapus";
    deleteButton.className = "delete-button";
    deleteButton.addEventListener("click", () => deleteTransaction(item.id));

    actionCell.append(editButton, deleteButton);
    row.appendChild(actionCell);

    transactionList.appendChild(row);
  });
}

/* =================================
   HITUNG SALDO
================================= */

function updateSummary() {
  let totalIncome = 0;
  let totalExpense = 0;

  transactions.forEach((item) => {
    const amount = Number(item.amount);

    if (item.type === "income") {
      totalIncome += amount;
    } else {
      totalExpense += amount;
    }
  });

  document.getElementById("income").textContent =
    rupiah(totalIncome);

  document.getElementById("expense").textContent =
    rupiah(totalExpense);

  document.getElementById("balance").textContent =
    rupiah(totalIncome - totalExpense);
}

/* =================================
   EDIT TRANSAKSI
================================= */

function editTransaction(id) {
  const item = transactions.find(
    (transaction) => transaction.id === id
  );

  if (!item) return;

  editingId = id;

  document.getElementById("type").value = item.type;
  document.getElementById("description").value = item.description;
  document.getElementById("category").value = item.category;
  document.getElementById("amount").value = item.amount;
  document.getElementById("date").value = item.transaction_date;

  document.getElementById("formTitle").textContent =
    "Edit Transaksi";

  saveButton.textContent = "Update Transaksi";
  cancelEdit.hidden = false;

  transactionForm.scrollIntoView({ behavior: "smooth" });
}

/* =================================
   HAPUS TRANSAKSI
================================= */

async function deleteTransaction(id) {
  const confirmed = confirm(
    "Apakah kamu yakin ingin menghapus transaksi ini?"
  );

  if (!confirmed || !currentUser) return;

  const { error } = await db
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", currentUser.id);

  if (error) {
    alert("Gagal menghapus: " + error.message);
    return;
  }

  await loadTransactions();
}

/* =================================
   RESET FORM
================================= */

function resetForm() {
  editingId = null;
  transactionForm.reset();

  document.getElementById("date").value =
    new Date().toLocaleDateString("en-CA");

  document.getElementById("formTitle").textContent =
    "Tambah Transaksi";

  saveButton.textContent = "Simpan Transaksi";
  cancelEdit.hidden = true;
}

cancelEdit.addEventListener("click", resetForm);

/* =================================
   LOGOUT
================================= */

document.getElementById("logoutButton")
  .addEventListener("click", async () => {
    const { error } = await db.auth.signOut();

    if (error) {
      alert("Gagal logout: " + error.message);
    }
  });

/* =================================
   REFRESH
================================= */

document.getElementById("refreshButton")
  .addEventListener("click", loadTransactions);

/* =================================
   MULAI APLIKASI
================================= */

checkSession();

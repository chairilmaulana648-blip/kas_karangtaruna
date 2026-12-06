const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vT-p9irT-1b3Gh7aW8DFoC0DozvBPAdnFv0ethXLaB3WF7TntFciRQqkDA2Hy_U8vhR2KKLykfr6_e7/pub?output=csv';
const EXPENSE_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR_YCxeX-2OXX0FjcVlVI-m0uZES7ykioKsS3OGNEkhfLLREcXC9lFg3fvjFH4NjNihWRZOLoy07u8S/pub?output=csv';
const DONATION_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQdqcGNag8Fho5I8Quwst13QXvIJYNd_OqU35zbATs4N7CXlDs9sh_Ytr8bXId-_425v5hTN_wUwlF8/pub?output=csv';
const MONTHLY_DUE = 2000;
let expenseRecords = [];
let donationRecords = [];
let expenseDataLoaded = false;
let donationDataLoaded = false;
let memberDataLoaded = false;
let expenseDataFailed = false;
let donationDataFailed = false;
let memberDataFailed = false;
let currentMemberIncome = null;
let currentDonationIncome = null;
let currentIncomeTotal = null;
let currentExpenseTotal = null;
const MONTHS = {
  januari: 0,
  februari: 1,
  maret: 2,
  april: 3,
  mei: 4,
  juni: 5,
  juli: 6,
  agustus: 7,
  september: 8,
  oktober: 9,
  november: 10,
  desember: 11,
};

document.addEventListener('DOMContentLoaded', () => {
  initializeThemeToggle();
  initializePrintButtons();
  initializeMobileMenu();
  initializeNavigation();
  initializeDonationPlaceholder();
  initializeExpensePlaceholder();
  loadSpreadsheet();
  loadDonationSpreadsheet();
  loadExpenseSpreadsheet();
});

function initializeThemeToggle() {
  const toggleBtn = document.getElementById('themeToggle');
  const root = document.documentElement;
  const savedTheme = localStorage.getItem('kas-kartar-theme');
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');

  const applyTheme = (theme) => {
    const isDark = theme === 'dark';
    root.dataset.theme = theme;
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', String(isDark));
      toggleBtn.setAttribute('aria-label', isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap');
    }
  };

  applyTheme(initialTheme);

  if (!toggleBtn) return;
  toggleBtn.addEventListener('click', () => {
    const nextTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(nextTheme);
    localStorage.setItem('kas-kartar-theme', nextTheme);
  });
}

function initializePrintButtons() {
  ['printBtn', 'mobilePrintBtn'].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener('click', () => window.print());
    }
  });
}

function initializeMobileMenu() {
  const menuButton = document.getElementById('mobileMenuBtn');
  const menu = document.getElementById('mobileMenu');
  const openIcon = document.getElementById('menuOpenIcon');
  const closeIcon = document.getElementById('menuCloseIcon');

  if (!menuButton || !menu) return;

  const setOpen = (isOpen) => {
    menu.classList.toggle('hidden', !isOpen);
    menuButton.setAttribute('aria-expanded', String(isOpen));
    if (openIcon) openIcon.classList.toggle('hidden', isOpen);
    if (closeIcon) closeIcon.classList.toggle('hidden', !isOpen);
  };

  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.addEventListener('click', () => {
    setOpen(menu.classList.contains('hidden'));
  });

  menu.querySelectorAll('.mobile-nav-link').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !menu.classList.contains('hidden')) {
      setOpen(false);
      menuButton.focus();
    }
  });
}

function initializeNavigation() {
  const sections = [...document.querySelectorAll('section[id]')];
  const navLinks = [...document.querySelectorAll('.nav-link')];

  if (!sections.length || !navLinks.length) return;

  const updateActiveLink = () => {
    const scrollPosition = window.scrollY + 120;
    let activeSection = '';

    sections.forEach((section) => {
      if (scrollPosition >= section.offsetTop) {
        activeSection = section.id;
      }
    });

    navLinks.forEach((link) => {
      link.classList.toggle('active-nav', link.dataset.target === activeSection);
    });
  };

  window.addEventListener('scroll', updateActiveLink, { passive: true });
  updateActiveLink();
}

function initializeExpensePlaceholder() {
  const body = document.getElementById('tbodyPengeluaran');
  if (!body) return;

  body.replaceChildren(createEmptyRow(
    4,
    'Memuat data pengeluaran dari spreadsheet...'
  ));
}

function initializeDonationPlaceholder() {
  const body = document.getElementById('tbodyPemasukan');
  if (!body) return;

  body.replaceChildren(createEmptyRow(
    4,
    'Memuat data pemasukan donatur dari spreadsheet...'
  ));
}

async function loadDonationSpreadsheet() {
  setDonationStatus('loading', 'Menghubungkan ke CSV pemasukan donatur...');

  try {
    const response = await fetch(DONATION_CSV_URL, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`Spreadsheet donatur mengembalikan HTTP ${response.status}`);
    }

    donationRecords = parseTransactions(
      await response.text(),
      'nama',
      'donasi'
    );
    donationDataLoaded = true;
    renderDonationData(getSelectedPeriod());
    setDonationStatus(
      'success',
      `${donationRecords.length} catatan pemasukan donatur dimuat dari spreadsheet.`
    );
  } catch (error) {
    console.error('Gagal memuat spreadsheet donatur:', error);
    donationDataFailed = true;
    currentDonationIncome = null;
    updateIncomeSummary();
    updateBalance();
    setDonationStatus(
      'error',
      'Gagal memuat CSV donatur. Periksa URL dan pastikan tab dipublikasikan sebagai CSV.'
    );
    setDonationLoadError();
  }
}

function setDonationLoadError() {
  const count = document.getElementById('totalPemasukanRows');
  if (count) count.textContent = '-';
  const totalCell = document.getElementById('totalFilteredPemasukan');
  if (totalCell) totalCell.textContent = 'Tidak tersedia';
  const body = document.getElementById('tbodyPemasukan');
  if (body) {
    body.replaceChildren(createEmptyRow(
      4,
      'Data pemasukan donatur tidak dapat ditampilkan karena CSV gagal dimuat.'
    ));
  }
}

async function loadExpenseSpreadsheet() {
  setExpenseStatus('loading', 'Menghubungkan ke CSV pengeluaran...');
  const total = document.getElementById('statPengeluaran');
  if (total) total.textContent = 'Memuat...';

  try {
    const response = await fetch(EXPENSE_CSV_URL, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`Spreadsheet pengeluaran mengembalikan HTTP ${response.status}`);
    }

    expenseRecords = parseExpenses(await response.text());
    expenseDataLoaded = true;
    renderExpenseData(getSelectedPeriod());
    setExpenseStatus(
      'success',
      `${expenseRecords.length} catatan pengeluaran dimuat dari spreadsheet.`
    );
  } catch (error) {
    console.error('Gagal memuat spreadsheet pengeluaran:', error);
    expenseDataFailed = true;
    currentExpenseTotal = null;
    updateBalance();
    setExpenseStatus(
      'error',
      'Gagal memuat CSV pengeluaran. Periksa URL dan pastikan tab dipublikasikan sebagai CSV.'
    );
    if (total) total.textContent = 'Tidak tersedia';
    const count = document.getElementById('totalPengeluaranRows');
    if (count) count.textContent = '-';
    const totalCell = document.getElementById('totalFilteredPengeluaran');
    if (totalCell) totalCell.textContent = 'Tidak tersedia';
    const body = document.getElementById('tbodyPengeluaran');
    if (body) {
      body.replaceChildren(createEmptyRow(
        4,
        'Data pengeluaran tidak dapat ditampilkan karena CSV gagal dimuat.'
      ));
    }
  }
}

async function loadSpreadsheet() {
  setSheetStatus('loading', 'Menghubungkan ke spreadsheet iuran...');
  setDataStatus('loading', 'Memuat spreadsheet...');

  try {
    const response = await fetch(SHEET_CSV_URL, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`Spreadsheet mengembalikan HTTP ${response.status}`);
    }

    const csv = await response.text();
    const members = parseMembers(csv);
    if (!members.length) {
      throw new Error('Tidak ada baris anggota yang dapat dibaca dari spreadsheet.');
    }

    renderSpreadsheetData(members);
    setSheetStatus(
      'success',
      `${members.length} anggota dimuat dari spreadsheet. Data diperbarui setiap kali halaman dibuka.`
    );
    setDataStatus('success', 'Tersambung');
  } catch (error) {
    console.error('Gagal memuat spreadsheet iuran:', error);
    memberDataFailed = true;
    setSheetStatus(
      'error',
      'Gagal memuat spreadsheet. Periksa koneksi internet dan pastikan tab iuran dipublikasikan sebagai CSV.'
    );
    setDataStatus('error', 'Gagal dimuat');
    renderLoadError();
  }
}

function setDataStatus(state, message) {
  const badge = document.getElementById('dataStatusBadge');
  const status = document.getElementById('dataStatus');
  if (badge) badge.dataset.state = state;
  if (status) status.textContent = message;
}

function setSheetStatus(state, message) {
  const status = document.getElementById('sheetStatus');
  if (!status) return;
  status.dataset.state = state;
  status.textContent = message;
}

function setExpenseStatus(state, message) {
  const status = document.getElementById('expenseStatus');
  if (!status) return;
  status.dataset.state = state;
  status.textContent = message;
}

function setDonationStatus(state, message) {
  const status = document.getElementById('donationStatus');
  if (!status) return;
  status.dataset.state = state;
  status.textContent = message;
}

function parseMembers(csv) {
  const rows = parseCsv(csv);
  const headerIndex = rows.findIndex((row) =>
    normalize(row[0]) === 'no.' && normalize(row[1]) === 'nama'
  );
  if (headerIndex < 0 || !rows[headerIndex + 1]) {
    throw new Error('Header kolom No. dan Nama tidak ditemukan.');
  }

  const header = rows[headerIndex];
  const monthHeader = rows[headerIndex + 1];
  const monthColumns = [];
  let activeYear = null;
  const columnCount = Math.max(header.length, monthHeader.length);

  for (let column = 0; column < columnCount; column += 1) {
    const yearMatch = (header[column] || '').match(/\b(20\d{2})\b/);
    if (yearMatch) activeYear = Number(yearMatch[1]);

    const month = MONTHS[normalize(monthHeader[column])];
    if (month !== undefined && activeYear !== null) {
      monthColumns.push({ column, year: activeYear, month });
    }
  }

  if (!monthColumns.length) {
    throw new Error('Kolom bulan dan tahun tidak ditemukan di spreadsheet.');
  }

  return rows.slice(headerIndex + 2)
    .filter((row) => /^\d+$/.test((row[0] || '').trim()) && (row[1] || '').trim())
    .map((row) => ({
      number: Number(row[0]),
      name: row[1].trim(),
      payments: monthColumns.map(({ column, year, month }) => ({
        year,
        month,
        paid: parseAmount(row[column]),
      })),
    }));
}

function parseExpenses(csv) {
  return parseTransactions(csv, 'keterangan', 'pengeluaran');
}

function parseTransactions(csv, descriptionHeader, dataType) {
  const rows = parseCsv(csv);
  const headerIndex = rows.findIndex((row) => {
    const headers = row.map(normalize);
    return headers.includes('tanggal')
      && headers.includes(descriptionHeader)
      && headers.includes('nominal');
  });
  if (headerIndex < 0) {
    throw new Error(`Kolom Tanggal, ${descriptionHeader}, dan Nominal tidak ditemukan.`);
  }

  const headers = rows[headerIndex].map(normalize);
  const dateIndex = headers.indexOf('tanggal');
  const descriptionIndex = headers.indexOf(descriptionHeader);
  const amountIndex = headers.indexOf('nominal');

  return rows.slice(headerIndex + 1)
    .filter((row) => row.some((value) => value.trim()))
    .map((row, index) => {
      const date = parseExpenseDate(row[dateIndex]);
      const description = (row[descriptionIndex] || '').trim();
      const rawAmount = (row[amountIndex] || '').trim();
      if (!date || !description || !rawAmount || !/\d/.test(rawAmount)) {
        throw new Error(`Data ${dataType} pada baris ${headerIndex + index + 2} tidak valid atau tidak lengkap.`);
      }

      return {
        date,
        description,
        amount: parseAmount(rawAmount),
      };
    });
}

function parseExpenseDate(value) {
  const rawDate = (value || '').trim();
  let year;
  let month;
  let day;
  let match = rawDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

  if (match) {
    year = Number(match[1]);
    month = Number(match[2]) - 1;
    day = Number(match[3]);
  } else {
    match = rawDate.match(/^(\d{1,2})[-/\s]([A-Za-z]+)[-/\s](\d{4})$/);
    if (!match) return null;

    const monthNames = {
      januari: 0, jan: 0, january: 0,
      februari: 1, feb: 1, february: 1,
      maret: 2, mar: 2, march: 2,
      april: 3, apr: 3,
      mei: 4, may: 4,
      juni: 5, jun: 5, june: 5,
      juli: 6, jul: 6, july: 6,
      agustus: 7, agu: 7, aug: 7, august: 7,
      september: 8, sep: 8,
      oktober: 9, okt: 9, oct: 9, october: 9,
      november: 10, nov: 10,
      desember: 11, des: 11, dec: 11, december: 11,
    };
    const monthName = normalize(match[2]);
    if (!Object.prototype.hasOwnProperty.call(monthNames, monthName)) return null;

    day = Number(match[1]);
    month = monthNames[monthName];
    year = Number(match[3]);
  }

  const date = new Date(year, month, day);
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) {
    return null;
  }
  return date;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n') {
      row.push(field.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }

  if (field.length || row.length) {
    row.push(field.replace(/\r$/, ''));
    rows.push(row);
  }

  if (rows[0] && rows[0][0]) {
    rows[0][0] = rows[0][0].replace(/^\uFEFF/, '');
  }

  return rows;
}

function normalize(value) {
  return (value || '').trim().toLocaleLowerCase('id-ID');
}

function parseAmount(value) {
  const digits = (value || '').replace(/[^\d-]/g, '');
  return digits ? Math.max(0, Number(digits)) : 0;
}

function renderSpreadsheetData(members) {
  memberDataLoaded = true;
  const memberCount = document.getElementById('totalAnggotaCount');
  if (memberCount) memberCount.textContent = `${members.length} anggota`;

  const periodSelect = document.getElementById('periodeSelect');
  const updatePeriod = () => {
    const period = getSelectedPeriod();
    const periodPayments = members.flatMap((member) =>
      member.payments.filter((payment) => period === 'all' || String(payment.year) === period)
    );
    const totalPaid = periodPayments.reduce((sum, payment) => sum + payment.paid, 0);
    currentMemberIncome = totalPaid;

    updateIncomeSummary();
    updateBalance();
    renderArrears(members, period);
    if (donationDataLoaded) renderDonationData(period);
    if (expenseDataLoaded) renderExpenseData(period);
  };

  if (periodSelect) periodSelect.addEventListener('change', updatePeriod);
  updatePeriod();
}

function getSelectedPeriod() {
  const periodSelect = document.getElementById('periodeSelect');
  return periodSelect ? periodSelect.value : '2026';
}

function renderDonationData(period) {
  const body = document.getElementById('tbodyPemasukan');
  if (!body) return;

  const visibleDonations = donationRecords.filter((donation) =>
    period === 'all' || String(donation.date.getFullYear()) === period
  );
  currentDonationIncome = visibleDonations.reduce((sum, donation) => sum + donation.amount, 0);

  body.replaceChildren(...visibleDonations.map(createDonationRow));
  if (!visibleDonations.length) {
    body.append(createEmptyRow(4, 'Belum ada pemasukan donatur pada periode ini.'));
  }

  const count = document.getElementById('totalPemasukanRows');
  if (count) count.textContent = String(visibleDonations.length);
  const totalCell = document.getElementById('totalFilteredPemasukan');
  if (totalCell) totalCell.textContent = formatRupiah(currentDonationIncome);
  updateIncomeSummary();
  updateBalance();
}

function updateIncomeSummary() {
  const income = document.getElementById('statPemasukan');
  const memberBreakdown = document.getElementById('incomeIuranBreakdown');
  const donationBreakdown = document.getElementById('incomeDonasiBreakdown');

  if (memberDataFailed || donationDataFailed) {
    currentIncomeTotal = null;
    if (income) income.textContent = 'Tidak tersedia';
    if (memberBreakdown) memberBreakdown.textContent = 'Tidak tersedia';
    if (donationBreakdown) donationBreakdown.textContent = 'Tidak tersedia';
    return;
  }
  if (!memberDataLoaded || !donationDataLoaded || currentMemberIncome === null || currentDonationIncome === null) {
    currentIncomeTotal = null;
    if (income) income.textContent = 'Memuat...';
    return;
  }

  currentIncomeTotal = currentMemberIncome + currentDonationIncome;
  if (income) income.textContent = formatRupiah(currentIncomeTotal);
  if (memberBreakdown) memberBreakdown.textContent = formatRupiah(currentMemberIncome);
  if (donationBreakdown) donationBreakdown.textContent = formatRupiah(currentDonationIncome);
}

function renderExpenseData(period) {
  const body = document.getElementById('tbodyPengeluaran');
  if (!body) return;

  const visibleExpenses = expenseRecords.filter((expense) =>
    period === 'all' || String(expense.date.getFullYear()) === period
  );
  const totalAmount = visibleExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  currentExpenseTotal = totalAmount;

  body.replaceChildren(...visibleExpenses.map(createExpenseRow));
  if (!visibleExpenses.length) {
    body.append(createEmptyRow(4, 'Tidak ada pengeluaran pada periode ini.'));
  }

  const total = document.getElementById('statPengeluaran');
  if (total) total.textContent = formatRupiah(totalAmount);
  const count = document.getElementById('totalPengeluaranRows');
  if (count) count.textContent = String(visibleExpenses.length);
  const totalCell = document.getElementById('totalFilteredPengeluaran');
  if (totalCell) totalCell.textContent = formatRupiah(totalAmount);
  updateBalance();
}

function updateBalance() {
  const balance = document.getElementById('statSaldo');
  if (!balance) return;

  if (memberDataFailed || donationDataFailed || expenseDataFailed) {
    balance.textContent = 'Tidak tersedia';
    return;
  }
  if (!memberDataLoaded || !donationDataLoaded || !expenseDataLoaded || currentIncomeTotal === null || currentExpenseTotal === null) {
    balance.textContent = 'Memuat...';
    return;
  }

  balance.textContent = formatRupiah(currentIncomeTotal - currentExpenseTotal);
}

function createExpenseRow(expense) {
  return createTransactionRow(expense, 'pengeluaran');
}

function createDonationRow(donation) {
  return createTransactionRow(donation, 'pemasukan');
}

function createTransactionRow(transaction, rowType) {
  const row = document.createElement('tr');
  row.className = `${rowType}-row`;

  const yearCell = document.createElement('td');
  const yearBadge = document.createElement('span');
  yearBadge.className = 'year-pill';
  yearBadge.textContent = String(transaction.date.getFullYear());
  yearCell.append(yearBadge);

  const dateCell = document.createElement('td');
  dateCell.className = 'row-date';
  dateCell.textContent = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(transaction.date);

  const descriptionCell = document.createElement('td');
  descriptionCell.className = 'row-title';
  descriptionCell.textContent = transaction.description;

  const amountCell = document.createElement('td');
  amountCell.className = `row-amount ${rowType === 'pemasukan' ? 'text-income' : 'text-expense'}`;
  amountCell.textContent = formatRupiah(transaction.amount);

  row.append(yearCell, dateCell, descriptionCell, amountCell);
  return row;
}

function renderArrears(members, selectedPeriod) {
  const today = new Date();
  const currentMonthKey = today.getFullYear() * 12 + today.getMonth();
  const body = document.getElementById('tbodyTunggakan');
  if (!body) return;

  const arrears = members.map((member) => {
    const unpaidMonths = member.payments
      .filter((payment) => {
        const monthKey = payment.year * 12 + payment.month;
        const matchesPeriod = selectedPeriod === 'all' || String(payment.year) === selectedPeriod;
        return matchesPeriod && monthKey <= currentMonthKey && payment.paid < MONTHLY_DUE;
      })
      .map((payment) => ({
        ...payment,
        amount: MONTHLY_DUE - payment.paid,
      }));

    return {
      ...member,
      unpaidMonths,
      totalDue: unpaidMonths.reduce((sum, payment) => sum + payment.amount, 0),
    };
  }).filter((member) => member.totalDue > 0);

  body.replaceChildren(...arrears.map(createArrearsRow));
  if (!arrears.length) {
    body.append(createEmptyRow(
      4,
      'Tidak ada tunggakan pada periode yang sudah jatuh tempo.'
    ));
  }

  const totalDue = arrears.reduce((sum, member) => sum + member.totalDue, 0);
  const count = document.getElementById('totalNominalTunggakan');
  if (count) count.textContent = formatRupiah(totalDue);

  const badgeCount = document.getElementById('badgeTunggakanCount');
  if (badgeCount) badgeCount.textContent = String(arrears.length);
  const mobileBadgeCount = document.getElementById('mobileBadgeTunggakanCount');
  if (mobileBadgeCount) mobileBadgeCount.textContent = String(arrears.length);

  const search = document.getElementById('searchTunggakan');
  const durationFilter = document.getElementById('filterBulanTunggakan');
  const filterRows = () => filterArrears(search, durationFilter);

  if (search && !search.dataset.bound) {
    search.addEventListener('input', filterRows);
    search.dataset.bound = 'true';
  }
  if (durationFilter && !durationFilter.dataset.bound) {
    durationFilter.addEventListener('change', filterRows);
    durationFilter.dataset.bound = 'true';
  }

  const resetButton = document.getElementById('resetTunggakanBtn');
  if (resetButton && !resetButton.dataset.bound) {
    resetButton.addEventListener('click', () => {
      if (search) search.value = '';
      if (durationFilter) durationFilter.value = 'all';
      filterRows();
    });
    resetButton.dataset.bound = 'true';
  }
  filterRows();
}

function createArrearsRow(member) {
  const row = document.createElement('tr');
  row.className = 'tunggakan-row';
  row.dataset.months = String(member.unpaidMonths.length);
  row.dataset.name = member.name.toLocaleLowerCase('id-ID');
  row.dataset.totalDue = String(member.totalDue);

  const numberCell = document.createElement('td');
  numberCell.className = 'row-number';
  numberCell.textContent = String(member.number);

  const nameCell = document.createElement('td');
  nameCell.className = 'row-title';
  nameCell.textContent = member.name;

  const monthsCell = document.createElement('td');
  monthsCell.textContent = member.unpaidMonths
    .map((payment) => formatMonth(payment.year, payment.month))
    .join(', ');

  const amountCell = document.createElement('td');
  amountCell.className = 'row-amount text-expense';
  amountCell.textContent = formatRupiah(member.totalDue);

  row.append(numberCell, nameCell, monthsCell, amountCell);
  return row;
}

function createEmptyRow(columnCount, message) {
  const row = document.createElement('tr');
  const cell = document.createElement('td');
  cell.colSpan = columnCount;
  cell.className = 'empty-state';
  cell.textContent = message;
  row.append(cell);
  return row;
}

function filterArrears(search, durationFilter) {
  const query = normalize(search ? search.value : '');
  const selectedDuration = durationFilter ? durationFilter.value : 'all';
  const rows = [...document.querySelectorAll('#tbodyTunggakan .tunggakan-row')];
  let total = 0;
  let visibleCount = 0;

  rows.forEach((row) => {
    const months = Number(row.dataset.months);
    const matchesQuery = row.textContent.toLocaleLowerCase('id-ID').includes(query);
    const matchesDuration = selectedDuration === 'critical'
      ? months > 3
      : selectedDuration === 'warning'
        ? months >= 1 && months <= 3
        : true;
    const visible = matchesQuery && matchesDuration;

    row.hidden = !visible;
    if (visible) {
      visibleCount += 1;
      total += Number(row.dataset.totalDue);
    }
  });

  const totalCell = document.getElementById('totalFilteredTunggakan');
  if (totalCell) totalCell.textContent = formatRupiah(total);

  let emptyRow = document.querySelector('#tbodyTunggakan .filter-empty-row');
  if (!emptyRow && rows.length) {
    emptyRow = createEmptyRow(4, 'Tidak ada anggota yang sesuai dengan pencarian.');
    emptyRow.classList.add('filter-empty-row');
    document.getElementById('tbodyTunggakan').append(emptyRow);
  }
  if (emptyRow) emptyRow.hidden = visibleCount > 0;
}

function renderLoadError() {
  memberDataFailed = true;
  memberDataLoaded = false;
  currentMemberIncome = null;
  updateIncomeSummary();
  updateBalance();

  const memberCount = document.getElementById('totalAnggotaCount');
  if (memberCount) memberCount.textContent = 'Tidak tersedia';
  const income = document.getElementById('statPemasukan');
  if (income) income.textContent = 'Tidak tersedia';
  const arrearsBody = document.getElementById('tbodyTunggakan');
  if (arrearsBody) {
    arrearsBody.replaceChildren(createEmptyRow(
      4,
      'Data tunggakan tidak dapat ditampilkan karena spreadsheet gagal dimuat.'
    ));
  }
  const totalDue = document.getElementById('totalNominalTunggakan');
  if (totalDue) totalDue.textContent = 'Tidak tersedia';
  const totalFiltered = document.getElementById('totalFilteredTunggakan');
  if (totalFiltered) totalFiltered.textContent = 'Tidak tersedia';
  const badgeCount = document.getElementById('badgeTunggakanCount');
  if (badgeCount) badgeCount.textContent = '-';
  const mobileBadgeCount = document.getElementById('mobileBadgeTunggakanCount');
  if (mobileBadgeCount) mobileBadgeCount.textContent = '-';
}

function formatMonth(year, month) {
  const date = new Date(year, month, 1);
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(date);
}

function formatRupiah(amount) {
  const formattedAmount = Math.abs(amount).toLocaleString('id-ID');
  return amount < 0 ? `-Rp ${formattedAmount}` : `Rp ${formattedAmount}`;
}

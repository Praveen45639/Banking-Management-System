/**
 * Apex Vault - Banking Management System
 * Core Frontend Application Logic connected to Spring Boot REST API
 */

// --- Backend API Base Configuration ---
const API_BASE = "http://localhost:8082";

// System Config
const SYSTEM_SECRET_KEY = "APEX123";

// Helper: Get Basic Auth Headers for REST calls
function getHeaders() {
  const admin = JSON.parse(localStorage.getItem('apex_admin_user'));
  if (!admin) {
    return {
      'Content-Type': 'application/json'
    };
  }
  // Base64 encode email:password
  const credentials = btoa(`${admin.email}:${admin.password}`);
  return {
    'Content-Type': 'application/json',
    'Authorization': `Basic ${credentials}`
  };
}

// --- Local session persistence ---
const DB = {
  getSession: () => JSON.parse(localStorage.getItem('apex_active_session')),
  setSession: (data) => localStorage.setItem('apex_active_session', JSON.stringify(data)),
  clearSession: () => localStorage.removeItem('apex_active_session'),
};

// In-Memory state for current runtime
const State = {
  currentAdmin: null,
  customers: [],       // Loaded from /customer/getAll (excluding admin account)
  transactions: [],    // Loaded from /bank/getAll
  activeTab: 'overview',
  txSelectedCustomer: null
};

// --- Toast Notification Utility ---
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let iconSvg = '';
  if (type === 'success') {
    iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  } else if (type === 'error') {
    iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
  } else {
    iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="12" x2="12" y2="16"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
  }

  toast.innerHTML = `
    <span class="toast-icon">${iconSvg}</span>
    <span>${message}</span>
  `;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.remove();
  }, 4500);
}

// --- Sync state from Spring Boot Backend ---
async function syncFromBackend() {
  try {
    const admin = JSON.parse(localStorage.getItem('apex_admin_user'));
    if (!admin) return;

    // 1. Fetch Customers
    const custRes = await fetch(`${API_BASE}/customer/getAll`, {
      method: "GET",
      headers: getHeaders()
    });

    if (!custRes.ok) {
      throw new Error(`Failed to load customers: HTTP ${custRes.status}`);
    }

    const allUsers = await custRes.json();
    
    // Filter out the administrator's own account from the customer list
    State.customers = allUsers.filter(u => u.email.toLowerCase() !== admin.email.toLowerCase());

    // 2. Fetch Transactions
    const txRes = await fetch(`${API_BASE}/bank/getAll`, {
      method: "GET",
      headers: getHeaders()
    });

    if (!txRes.ok) {
      throw new Error(`Failed to load transaction ledger: HTTP ${txRes.status}`);
    }

    const allTx = await txRes.json();
    
    // Filter transactions: only show those belonging to non-admin customers, ordered by transaction ID desc
    State.transactions = allTx
      .filter(tx => tx.customer && tx.customer.email.toLowerCase() !== admin.email.toLowerCase())
      .sort((a, b) => b.bid - a.bid);

  } catch (error) {
    console.error("Backend Sync Error:", error);
    showToast("Server Connection Failed: Make sure Spring Boot is running on port 8082.", "error");
  }
}

// --- Navigation & View Switching ---
function switchView(viewId) {
  document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
  
  const target = document.getElementById(viewId);
  if (target) {
    target.classList.add('active');
  }

  document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
  
  if (viewId === 'view-home') {
    document.getElementById('nav-home').classList.add('active');
  } else if (viewId === 'view-auth') {
    document.getElementById('nav-portal').classList.add('active');
  } else if (viewId === 'view-dashboard') {
    document.getElementById('nav-dashboard').classList.add('active');
    renderOverviewDashboard();
    renderCustomersLedger();
    renderTransactionsLedger();
  }
}

// --- Dynamic Dashboard Sub-Tabs ---
function switchDashboardTab(tabName) {
  State.activeTab = tabName;
  
  document.querySelectorAll('.sidebar-btn').forEach(btn => {
    if (btn.getAttribute('data-tab') === tabName) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  document.querySelectorAll('.tab-content').forEach(content => {
    content.classList.remove('active');
  });
  
  const targetTab = document.getElementById(`tab-${tabName}`);
  if (targetTab) {
    targetTab.classList.add('active');
  }

  if (tabName === 'overview') {
    syncFromBackend().then(() => renderOverviewDashboard());
  } else if (tabName === 'ledger') {
    syncFromBackend().then(() => {
      renderCustomersLedger();
      renderTransactionsLedger();
    });
  } else if (tabName === 'transactions') {
    resetTransactionForm();
  } else if (tabName === 'create-account') {
    // Generate a random 10-digit account number and display it
    const randomAccNo = Math.floor(1000000000 + Math.random() * 9000000000);
    document.getElementById('cust-account-number').value = randomAccNo;
  }
}

// --- Authentication UI Tabs (Login vs Register) ---
function switchAuthTab(type) {
  const loginTab = document.getElementById('tab-login-btn');
  const registerTab = document.getElementById('tab-register-btn');
  const loginForm = document.getElementById('form-login');
  const registerForm = document.getElementById('form-register');
  const registerFields = document.getElementById('register-fields');
  const registerClosedInfo = document.getElementById('register-closed-info');

  if (type === 'login') {
    loginTab.classList.add('active');
    registerTab.classList.remove('active');
    loginForm.style.display = 'block';
    registerForm.style.display = 'none';
  } else {
    loginTab.classList.remove('active');
    registerTab.classList.add('active');
    loginForm.style.display = 'none';
    registerForm.style.display = 'block';

    // Lockout registration UI if an admin credentials exists in local storage
    if (localStorage.getItem('apex_admin_registered')) {
      registerFields.style.display = 'none';
      registerClosedInfo.style.display = 'block';
    } else {
      registerFields.style.display = 'block';
      registerClosedInfo.style.display = 'none';
    }
  }
}

// --- Check Authorization State ---
function checkAuth() {
  const session = DB.getSession();
  const cachedAdmin = JSON.parse(localStorage.getItem('apex_admin_user'));
  
  if (session && cachedAdmin) {
    State.currentAdmin = cachedAdmin;
    document.getElementById('nav-dashboard').style.display = 'inline-block';
    document.getElementById('user-badge').style.display = 'flex';
    document.getElementById('nav-logout').style.display = 'inline-block';
    document.getElementById('nav-portal').style.display = 'none';
    
    document.getElementById('user-avatar').innerText = cachedAdmin.email.charAt(0).toUpperCase();
    document.getElementById('user-name').innerText = "Administrator";
    return true;
  } else {
    State.currentAdmin = null;
    document.getElementById('nav-dashboard').style.display = 'none';
    document.getElementById('user-badge').style.display = 'none';
    document.getElementById('nav-logout').style.display = 'none';
    document.getElementById('nav-portal').style.display = 'inline-block';
    return false;
  }
}

// --- Form Handlers ---

// 1. Admin Registration (Calls Backend /customer/register)
async function handleAdminRegister(e) {
  e.preventDefault();

  if (localStorage.getItem('apex_admin_registered')) {
    showToast("Registration locked: An Admin is already registered.", "error");
    return;
  }

  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const confirm = document.getElementById('reg-confirm').value;
  const secretKey = document.getElementById('reg-secret').value.trim();

  if (!name || !email || !password || !secretKey) {
    showToast("Please fill in all registration fields.", "error");
    return;
  }

  if (password !== confirm) {
    showToast("Passwords do not match.", "error");
    return;
  }

  if (secretKey !== SYSTEM_SECRET_KEY) {
    showToast("Invalid registration secret key.", "error");
    return;
  }

  try {
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.innerText = "Creating Admin Account...";

    // Map to Spring Boot Customer structure:
    // { email, password, account_number, account_balance }
    const adminPayload = {
      email: email,
      password: password,
      account_number: 9999999999, // Static admin placeholder account
      account_balance: 0.0
    };

    const response = await fetch(`${API_BASE}/customer/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(adminPayload)
    });

    if (!response.ok) {
      throw new Error(`Server returned HTTP ${response.status}`);
    }

    const createdAdmin = await response.json();
    
    // Save Admin Cache Locally
    localStorage.setItem('apex_admin_registered', 'true');
    localStorage.setItem('apex_admin_user', JSON.stringify({ email, password }));

    showToast("Admin account registered successfully in Backend Database!", "success");
    e.target.reset();
    submitBtn.disabled = false;
    submitBtn.innerText = "Register Administrator";
    
    switchAuthTab('login');
  } catch (error) {
    console.error("Backend Register Error:", error);
    showToast("Registration failed: Make sure Spring Boot is running on port 8082.", "error");
    e.target.querySelector('button[type="submit"]').disabled = false;
    e.target.querySelector('button[type="submit"]').innerText = "Register Administrator";
  }
}

// 2. Admin Login (Queries Backend /customer/login)
async function handleAdminLogin(e) {
  e.preventDefault();

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  try {
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.innerText = "Authenticating Session...";

    // Authenticate by posting to /customer/login
    const response = await fetch(`${API_BASE}/customer/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    if (response.status === 200) {
      // Login successful
      DB.setSession({ loggedIn: true, time: new Date().toISOString() });
      
      // Update local credentials cache
      localStorage.setItem('apex_admin_user', JSON.stringify({ email, password }));
      localStorage.setItem('apex_admin_registered', 'true');
      
      showToast("Access granted. Querying database...", "info");
      
      // Pull latest database state
      await syncFromBackend();
      
      checkAuth();
      showToast("System online. Dashboard unlocked.", "success");
      e.target.reset();
      
      submitBtn.disabled = false;
      submitBtn.innerText = "Authorize Session";
      
      switchView('view-dashboard');
      switchDashboardTab('overview');
    } else {
      showToast("Invalid credentials. Access denied.", "error");
      submitBtn.disabled = false;
      submitBtn.innerText = "Authorize Session";
    }
  } catch (error) {
    console.error("Backend Login Error:", error);
    showToast("Login failed: Make sure Spring Boot is running on port 8082.", "error");
    e.target.querySelector('button[type="submit"]').disabled = false;
    e.target.querySelector('button[type="submit"]').innerText = "Authorize Session";
  }
}

// 3. Admin Logout
function handleAdminLogout() {
  DB.clearSession();
  localStorage.removeItem('apex_admin_user');
  State.currentAdmin = null;
  State.customers = [];
  State.transactions = [];
  checkAuth();
  showToast("Session closed successfully.", "info");
  switchView('view-home');
}

// 4. Provision Customer Account (Calls Backend /customer/register & /bank/deposit)
async function handleCreateCustomer(e) {
  e.preventDefault();

  if (!checkAuth()) {
    showToast("Session expired. Please log in again.", "error");
    switchView('view-auth');
    return;
  }

  const email = document.getElementById('cust-email').value.trim();
  const password = document.getElementById('cust-password').value;
  const accountNo = parseInt(document.getElementById('cust-account-number').value);
  const initialBalance = parseFloat(document.getElementById('cust-balance').value);

  if (!email || !password || isNaN(accountNo) || isNaN(initialBalance) || initialBalance < 0) {
    showToast("Please fill all details correctly.", "error");
    return;
  }

  try {
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.innerText = "Saving to MySQL...";

    // 1. Register Customer entity in backend (starts with balance 0.0)
    const customerPayload = {
      email: email,
      password: password,
      account_number: accountNo,
      account_balance: 0.0
    };

    const regResponse = await fetch(`${API_BASE}/customer/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(customerPayload)
    });

    if (!regResponse.ok) {
      throw new Error(`Customer registration failed: HTTP ${regResponse.status}`);
    }

    const createdCustomer = await regResponse.json();
    const customerId = createdCustomer.cid;

    // 2. If initial balance > 0, post deposit transaction to /bank/deposit/{cid}/{amount}
    if (initialBalance > 0) {
      const depResponse = await fetch(`${API_BASE}/bank/deposit/${customerId}/${initialBalance}`, {
        method: "POST",
        headers: getHeaders()
      });

      if (!depResponse.ok) {
        throw new Error(`Initial deposit failed: HTTP ${depResponse.status}`);
      }
    }

    // Refresh database state
    await syncFromBackend();

    showToast(`Account #${accountNo} successfully created!`, "success");
    e.target.reset();
    submitBtn.disabled = false;
    submitBtn.innerText = "Create Account";

    switchDashboardTab('ledger');
  } catch (error) {
    console.error("Provisioning Customer Error:", error);
    showToast(`Failed to create account: ${error.message}`, "error");
    e.target.querySelector('button[type="submit"]').disabled = false;
    e.target.querySelector('button[type="submit"]').innerText = "Create Account";
  }
}

// --- Customer Search autocomplete ---
let filteredSearchCustomers = [];

function handleTxCustomerSearch(e) {
  const query = e.target.value.toLowerCase().trim();
  const resultsDiv = document.getElementById('tx-search-results');
  
  if (!query) {
    resultsDiv.style.display = 'none';
    return;
  }

  filteredSearchCustomers = State.customers.filter(c => 
    c.email.toLowerCase().includes(query) || 
    c.account_number.toString().includes(query)
  );

  if (filteredSearchCustomers.length === 0) {
    resultsDiv.innerHTML = '<div style="padding: 0.75rem; color: var(--color-text-muted); font-size: 0.85rem;">No client found</div>';
  } else {
    resultsDiv.innerHTML = filteredSearchCustomers.map(c => `
      <div class="search-result-item" 
           data-cid="${c.cid}" 
           style="padding: 0.75rem 1rem; cursor: pointer; border-bottom: 1px solid var(--border-color); font-size: 0.9rem; transition: var(--transition-fast);">
        <strong style="color: #fff;">${c.email}</strong> 
        <span style="color: var(--accent-cyan); float: right; font-family: var(--font-display);">${c.account_number}</span>
      </div>
    `).join('');
    
    resultsDiv.querySelectorAll('.search-result-item').forEach(item => {
      item.addEventListener('mouseenter', () => item.style.backgroundColor = 'rgba(255, 255, 255, 0.05)');
      item.addEventListener('mouseleave', () => item.style.backgroundColor = 'transparent');
      item.addEventListener('click', () => selectCustomerForTransaction(parseInt(item.getAttribute('data-cid'))));
    });
  }
  
  resultsDiv.style.display = 'block';
}

function selectCustomerForTransaction(cid) {
  const customer = State.customers.find(c => c.cid === cid);
  
  if (!customer) {
    showToast("Error locating customer.", "error");
    return;
  }

  State.txSelectedCustomer = customer;
  
  document.getElementById('tx-search-input').value = `${customer.email} (${customer.account_number})`;
  document.getElementById('tx-search-results').style.display = 'none';
  document.getElementById('tx-customer-empty').style.display = 'none';
  
  document.getElementById('tx-detail-name').innerText = customer.email;
  document.getElementById('tx-detail-account').innerText = customer.account_number;
  document.getElementById('tx-detail-type').innerText = `Customer ID: ${customer.cid}`;
  document.getElementById('tx-detail-balance').innerText = `₹${customer.account_balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  document.getElementById('tx-customer-details').classList.add('active');
  
  document.getElementById('tx-selected-account').value = customer.cid;
  document.getElementById('tx-amount').disabled = false;
  document.getElementById('tx-desc').disabled = false;
  document.getElementById('tx-submit-btn').disabled = false;
}

function resetTransactionForm() {
  State.txSelectedCustomer = null;
  document.getElementById('tx-search-input').value = '';
  document.getElementById('tx-search-results').style.display = 'none';
  document.getElementById('tx-customer-details').classList.remove('active');
  document.getElementById('tx-customer-empty').style.display = 'block';
  
  document.getElementById('tx-selected-account').value = '';
  document.getElementById('tx-amount').value = '';
  document.getElementById('tx-amount').disabled = true;
  document.getElementById('tx-desc').value = '';
  document.getElementById('tx-desc').disabled = true;
  document.getElementById('tx-submit-btn').disabled = true;
}

// 5. Execute Deposit / Withdrawal (Calls Backend /bank/deposit or /bank/withdraw)
async function handlePostTransaction(e) {
  e.preventDefault();

  if (!checkAuth()) {
    showToast("Session expired. Please log in again.", "error");
    switchView('view-auth');
    return;
  }

  const cid = parseInt(document.getElementById('tx-selected-account').value);
  const amount = parseFloat(document.getElementById('tx-amount').value);
  const description = document.getElementById('tx-desc').value.trim();
  const txType = document.querySelector('.type-btn.active').getAttribute('data-type'); // 'deposit' or 'withdraw'

  if (isNaN(cid) || isNaN(amount) || amount <= 0 || !description) {
    showToast("Please enter transaction specifics correctly.", "error");
    return;
  }

  const customer = State.customers.find(c => c.cid === cid);
  if (!customer) {
    showToast("Customer profile not found.", "error");
    return;
  }

  if (txType === 'withdraw' && customer.account_balance < amount) {
    showToast(`Insufficient funds. Available: ₹${customer.account_balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, "error");
    return;
  }

  try {
    const submitBtn = document.getElementById('tx-submit-btn');
    submitBtn.disabled = true;
    submitBtn.innerText = "Posting to Server...";

    // API Post target: /bank/deposit/{cid}/{amount} or /bank/withdraw/{cid}/{amount}
    const response = await fetch(`${API_BASE}/bank/${txType}/${cid}/${amount}`, {
      method: "POST",
      headers: getHeaders()
    });

    if (!response.ok) {
      throw new Error(`Server returned HTTP ${response.status}`);
    }

    // Refresh state
    await syncFromBackend();

    showToast(`Transaction posted successfully!`, "success");
    
    // Refresh display
    selectCustomerForTransaction(cid);
    document.getElementById('tx-amount').value = '';
    document.getElementById('tx-desc').value = '';
    
    submitBtn.disabled = false;
    submitBtn.innerText = "Post Transaction";
  } catch (error) {
    console.error("Posting Transaction Error:", error);
    showToast("Post failed: " + error.message, "error");
    document.getElementById('tx-submit-btn').disabled = false;
    document.getElementById('tx-submit-btn').innerText = "Post Transaction";
  }
}

// --- UI rendering methods ---

// 1. Dashboard Overview widgets
function renderOverviewDashboard() {
  const totalCustomers = State.customers.length;
  const netLiquidity = State.customers.reduce((sum, c) => sum + c.account_balance, 0);
  
  const totalDeposits = State.transactions
    .filter(t => t.deposit > 0)
    .reduce((sum, t) => sum + t.deposit, 0);
    
  const totalWithdrawals = State.transactions
    .filter(t => t.withdraw > 0)
    .reduce((sum, t) => sum + t.withdraw, 0);

  document.getElementById('stat-customers-count').innerText = totalCustomers;
  document.getElementById('stat-liquidity').innerText = `₹${netLiquidity.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  document.getElementById('stat-deposits').innerText = `₹${totalDeposits.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  document.getElementById('stat-withdrawals').innerText = `₹${totalWithdrawals.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Donut chart ratios (mock account types since DB doesn't have it, or count even/odd account numbers as savings/current ratio)
  const savingsCount = State.customers.filter(c => c.account_number % 2 === 0).length;
  const currentCount = totalCustomers - savingsCount;
  
  document.getElementById('donut-total-comp').innerText = totalCustomers;

  const donutSavingsSegment = document.getElementById('donut-savings-segment');
  const donutCurrentSegment = document.getElementById('donut-current-segment');
  
  if (totalCustomers === 0) {
    document.getElementById('donut-savings-pct').innerText = '0%';
    document.getElementById('donut-current-pct').innerText = '0%';
    donutSavingsSegment.setAttribute('stroke-dasharray', '0 100');
    donutCurrentSegment.setAttribute('stroke-dasharray', '0 100');
  } else {
    const savingsPct = Math.round((savingsCount / totalCustomers) * 100);
    const currentPct = 100 - savingsPct;
    
    document.getElementById('donut-savings-pct').innerText = `${savingsPct}%`;
    document.getElementById('donut-current-pct').innerText = `${currentPct}%`;

    donutSavingsSegment.setAttribute('stroke-dasharray', `${savingsPct} 100`);
    donutCurrentSegment.setAttribute('stroke-dasharray', `${currentPct} 100`);
    donutCurrentSegment.setAttribute('stroke-dashoffset', `${100 - savingsPct}`);
  }

  // Draw volume charts
  renderSVGBarChart(totalDeposits, totalWithdrawals);

  // Render recent 5 transactions
  const recentTransactions = State.transactions.slice(0, 5);
  const recentTbody = document.getElementById('dashboard-recent-transactions-tbody');
  
  if (recentTransactions.length === 0) {
    recentTbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--color-text-muted);">
          No ledger transactions stored in database yet.
        </td>
      </tr>
    `;
  } else {
    recentTbody.innerHTML = recentTransactions.map(t => {
      const isDeposit = t.deposit > 0;
      const amt = isDeposit ? t.deposit : t.withdraw;
      const email = t.customer ? t.customer.email : "Unknown";
      const accNo = t.customer ? t.customer.account_number : "-";
      return `
        <tr>
          <td class="account-number" style="color: var(--accent-cyan); font-weight: 500;">TX-${t.bid}</td>
          <td class="account-number">${accNo}</td>
          <td style="font-size: 0.85rem; color: #fff;">${email}</td>
          <td><span class="badge badge-${isDeposit ? 'deposit' : 'withdraw'}">${isDeposit ? 'DEPOSIT' : 'WITHDRAW'}</span></td>
          <td><span class="amount-text ${isDeposit ? 'amount-positive' : 'amount-negative'}">
            ${isDeposit ? '+' : '-'}₹${amt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span></td>
          <td style="color: var(--color-text-muted); font-size: 0.85rem;">${isDeposit ? 'Cash Deposit' : 'Cash Withdrawal'}</td>
        </tr>
      `;
    }).join('');
  }
}

// 2. SVG Bar Chart
function renderSVGBarChart(deposits, withdrawals) {
  const chart = document.getElementById('overview-bar-chart');
  if (!chart) return;

  const maxVal = Math.max(deposits, withdrawals, 100);
  const scale = 120 / maxVal; 

  const depBarHeight = deposits * scale;
  const witBarHeight = withdrawals * scale;

  chart.innerHTML = `
    <line x1="50" y1="40" x2="550" y2="40" stroke="rgba(255, 255, 255, 0.05)" stroke-width="1" stroke-dasharray="4"></line>
    <line x1="50" y1="100" x2="550" y2="100" stroke="rgba(255, 255, 255, 0.05)" stroke-width="1" stroke-dasharray="4"></line>
    <line x1="50" y1="160" x2="550" y2="160" stroke="rgba(255, 255, 255, 0.1)" stroke-width="1.5"></line>

    <rect x="180" y="${160 - depBarHeight}" width="80" height="${depBarHeight}" rx="6" fill="url(#grad-deposit)" filter="drop-shadow(0px 4px 10px rgba(16, 185, 129, 0.15))"></rect>
    <text x="220" y="${150 - depBarHeight}" text-anchor="middle" fill="#10b981" font-family="var(--font-display)" font-weight="700" font-size="12">
      ₹${deposits.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
    </text>
    <text x="220" y="180" text-anchor="middle" fill="var(--color-text-muted)" font-family="var(--font-display)" font-size="12">Gross Deposits</text>

    <rect x="340" y="${160 - witBarHeight}" width="80" height="${witBarHeight}" rx="6" fill="url(#grad-withdraw)" filter="drop-shadow(0px 4px 10px rgba(239, 68, 68, 0.15))"></rect>
    <text x="380" y="${150 - witBarHeight}" text-anchor="middle" fill="#ef4444" font-family="var(--font-display)" font-weight="700" font-size="12">
      ₹${withdrawals.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
    </text>
    <text x="380" y="180" text-anchor="middle" fill="var(--color-text-muted)" font-family="var(--font-display)" font-size="12">Gross Withdraws</text>

    <defs>
      <linearGradient id="grad-deposit" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#10b981" stop-opacity="1" />
        <stop offset="100%" stop-color="#059669" stop-opacity="0.2" />
      </linearGradient>
      <linearGradient id="grad-withdraw" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#ef4444" stop-opacity="1" />
        <stop offset="100%" stop-color="#dc2626" stop-opacity="0.2" />
      </linearGradient>
    </defs>
  `;
}

// 3. Customer Directory Table
function renderCustomersLedger() {
  const searchQuery = document.getElementById('ledger-customer-search').value.toLowerCase().trim();

  let customers = [...State.customers];

  if (searchQuery) {
    customers = customers.filter(c => 
      c.email.toLowerCase().includes(searchQuery) ||
      c.account_number.toString().includes(searchQuery)
    );
  }

  const tbody = document.getElementById('ledger-customers-tbody');
  if (!tbody) return;

  if (customers.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" style="text-align: center; color: var(--color-text-muted); padding: 2rem;">
          No customer accounts found.
        </td>
      </tr>
    `;
  } else {
    tbody.innerHTML = customers.map(c => `
      <tr>
        <td class="account-number" style="color: var(--accent-purple);">${c.cid}</td>
        <td class="account-number" style="color: var(--accent-cyan);">${c.account_number}</td>
        <td style="font-weight: 500; color: #fff;">${c.email}</td>
        <td><span class="amount-text" style="color: #fff;">₹${c.account_balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></td>
      </tr>
    `).join('');
  }
}

// 4. Master Transaction Ledger Table
function renderTransactionsLedger() {
  const searchQuery = document.getElementById('ledger-tx-search').value.toLowerCase().trim();
  const filterType = document.getElementById('ledger-tx-filter-type').value;

  let transactions = [...State.transactions];

  if (searchQuery) {
    transactions = transactions.filter(t => 
      t.bid.toString().includes(searchQuery) ||
      (t.customer && t.customer.email.toLowerCase().includes(searchQuery)) ||
      (t.customer && t.customer.account_number.toString().includes(searchQuery))
    );
  }

  if (filterType !== 'All') {
    transactions = transactions.filter(t => {
      const isDeposit = t.deposit > 0;
      return filterType === 'deposit' ? isDeposit : !isDeposit;
    });
  }

  const tbody = document.getElementById('ledger-transactions-tbody');
  if (!tbody) return;

  if (transactions.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--color-text-muted); padding: 2rem;">
          No matching transaction audits found.
        </td>
      </tr>
    `;
  } else {
    tbody.innerHTML = transactions.map(t => {
      const isDeposit = t.deposit > 0;
      const amt = isDeposit ? t.deposit : t.withdraw;
      const email = t.customer ? t.customer.email : "Unknown";
      const accNo = t.customer ? t.customer.account_number : "-";
      return `
        <tr>
          <td class="account-number" style="color: var(--accent-cyan); font-weight: 500;">TX-${t.bid}</td>
          <td class="account-number">${accNo}</td>
          <td style="font-weight: 500; color: #fff;">${email}</td>
          <td><span class="badge badge-${isDeposit ? 'deposit' : 'withdraw'}">${isDeposit ? 'DEPOSIT' : 'WITHDRAW'}</span></td>
          <td><span class="amount-text ${isDeposit ? 'amount-positive' : 'amount-negative'}">
            ${isDeposit ? '+' : '-'}₹${amt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span></td>
          <td style="color: var(--color-text-muted); font-size: 0.85rem;">${isDeposit ? 'Cash Deposit' : 'Cash Withdrawal'}</td>
        </tr>
      `;
    }).join('');
  }
}


// --- App Initialization Bootstrapper ---
async function initializeWorkspace() {
  try {
    const session = DB.getSession();
    
    // Sync credentials cache
    if (session) {
      await syncFromBackend();
    }

    // Refresh views layouts
    checkAuth();
  } catch (error) {
    console.error("Initial load failed:", error);
    showToast("Server Connection Offline: Spring Boot server not detected on port 8082.", "error");
  }

  // --- Attach Event Listeners ---
  setupDOMEventListeners();
}

function setupDOMEventListeners() {
  // Navigation View Routers
  document.getElementById('nav-home').addEventListener('click', () => switchView('view-home'));
  
  document.getElementById('nav-portal').addEventListener('click', () => {
    switchView('view-auth');
    switchAuthTab(localStorage.getItem('apex_admin_registered') ? 'login' : 'register');
  });
  
  document.getElementById('nav-dashboard').addEventListener('click', () => {
    if (checkAuth()) {
      switchView('view-dashboard');
    } else {
      showToast("Access Denied. Please log in first.", "error");
      switchView('view-auth');
    }
  });

  document.getElementById('nav-logo-link').addEventListener('click', (e) => {
    e.preventDefault();
    switchView('view-home');
  });

  document.getElementById('nav-logout').addEventListener('click', handleAdminLogout);
  document.getElementById('sidebar-logout').addEventListener('click', handleAdminLogout);

  // Hero click call-to-actions
  document.getElementById('hero-enter-btn').addEventListener('click', () => {
    if (checkAuth()) {
      switchView('view-dashboard');
      switchDashboardTab('overview');
    } else {
      switchView('view-auth');
      switchAuthTab(localStorage.getItem('apex_admin_registered') ? 'login' : 'register');
    }
  });

  document.getElementById('hero-info-btn').addEventListener('click', () => {
    showToast("This workspace coordinates customer records, initial deposits, and audit trials securely.", "info");
  });

  // Auth Card Sub-Tabs
  document.getElementById('tab-login-btn').addEventListener('click', () => switchAuthTab('login'));
  document.getElementById('tab-register-btn').addEventListener('click', () => switchAuthTab('register'));

  // Auth Forms
  document.getElementById('form-register').addEventListener('submit', handleAdminRegister);
  document.getElementById('form-login').addEventListener('submit', handleAdminLogin);

  // Dashboard Sidebar buttons
  document.querySelectorAll('.sidebar-btn[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      switchDashboardTab(btn.getAttribute('data-tab'));
    });
  });

  document.getElementById('dashboard-view-all-ledger').addEventListener('click', () => {
    switchDashboardTab('ledger');
  });

  // Provision Client Form
  document.getElementById('form-create-customer').addEventListener('submit', handleCreateCustomer);

  // Transactions Lookup Autocomplete
  const searchInput = document.getElementById('tx-search-input');
  searchInput.addEventListener('input', handleTxCustomerSearch);
  searchInput.addEventListener('focus', handleTxCustomerSearch);
  
  document.addEventListener('click', (e) => {
    if (e.target !== searchInput && e.target.id !== 'tx-search-results') {
      document.getElementById('tx-search-results').style.display = 'none';
    }
  });

  // Type Toggle (Deposit/Withdraw)
  document.querySelectorAll('.transaction-type-selector .type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.transaction-type-selector .type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // Post Transaction form
  document.getElementById('form-transaction').addEventListener('submit', handlePostTransaction);

  // Ledgers search and query filters
  document.getElementById('ledger-customer-search').addEventListener('input', renderCustomersLedger);
  
  document.getElementById('ledger-tx-search').addEventListener('input', renderTransactionsLedger);
  document.getElementById('ledger-tx-filter-type').addEventListener('change', renderTransactionsLedger);
}

// Safely execute initialization logic
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeWorkspace);
} else {
  initializeWorkspace();
}

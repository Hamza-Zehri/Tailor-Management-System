// Very small state/store for this simple SPA
const state = {
  currentUser: null,
  currentView: 'dashboard',
  shop: null,
  hasUsers: false,
  lang: 'en'
};

async function bootstrap() {
  console.log('App bootstrapping...');
  try {
    if (!window.api) {
      throw new Error('window.api is not defined - preload script failed?');
    }
    const init = await window.api.getInitialState();
    console.log('Initial state received:', init);

    state.shop = init.shop;
    state.hasUsers = init.hasUsers;

    if (init.translations) {
      window.i18n.setTranslations(init.translations);
    }

    const settings = await window.api.getSettings();

    if (settings.app_language) {
      try {
        const parsed = JSON.parse(settings.app_language);
        state.lang = parsed;
      } catch {
        state.lang = 'en';
      }
    }
  } catch (error) {
    console.error('Fatal error during bootstrap:', error);
    const app = document.getElementById('app');
    if (app) {
      app.innerHTML = `<div style="color: red; padding: 20px;">
      <h2>Bootstrap Error</h2>
      <pre>${error.stack}</pre>
    </div>`;
    }
  }
  window.i18n.setLanguage(state.lang);
  render();
}


function setView(view) {
  state.currentView = view;
  render();
}

function setUser(user) {
  state.currentUser = user;
  render();
}

function setLang(lang) {
  state.lang = lang;
  window.i18n.setLanguage(lang);
  window.api.saveSettings({ app_language: lang });
  render();
}

function renderModal(title, content, onSave) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';

  const container = document.createElement('div');
  container.className = 'modal-container';

  const header = document.createElement('div');
  header.className = 'modal-header';
  const h = document.createElement('div');
  h.className = 'card-title';
  h.textContent = title;
  const close = document.createElement('button');
  close.className = 'btn btn-outline';
  close.textContent = '×';
  close.style.fontSize = '20px';
  close.onclick = () => overlay.remove();
  header.appendChild(h);
  header.appendChild(close);

  const body = document.createElement('div');
  body.className = 'modal-body';
  body.appendChild(content);

  const footer = document.createElement('div');
  footer.className = 'modal-footer';
  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn btn-outline';
  cancelBtn.textContent = window.i18n.t('cancel');
  cancelBtn.onclick = () => overlay.remove();

  const saveBtn = document.createElement('button');
  saveBtn.className = 'btn btn-primary';
  saveBtn.textContent = window.i18n.t('save');
  saveBtn.onclick = async () => {
    const success = await onSave();
    if (success !== false) {
      overlay.remove();
    }
  };

  footer.appendChild(cancelBtn);
  footer.appendChild(saveBtn);

  container.appendChild(header);
  container.appendChild(body);
  container.appendChild(footer);
  overlay.appendChild(container);

  document.body.appendChild(overlay);
}


function render() {
  const app = document.getElementById('app');
  app.innerHTML = '';

  if (!state.shop) {
    app.appendChild(renderShopSetup());
    return;
  }

  if (!state.hasUsers) {
    app.appendChild(renderInitialAdminSetup());
    return;
  }

  if (!state.currentUser) {
    app.appendChild(renderLogin());
    return;
  }

  app.appendChild(renderAppShell());
}

function renderShopSetup() {
  const wrapper = document.createElement('div');
  wrapper.className = 'login-wrapper';

  const card = document.createElement('div');
  card.className = 'login-card';

  const title = document.createElement('div');
  title.className = 'login-title';
  title.textContent = window.i18n.t('shop_setup_title');

  const subtitle = document.createElement('div');
  subtitle.className = 'login-subtitle';
  subtitle.textContent = window.i18n.t('shop_setup_subtitle');

  const logo = document.createElement('div');
  logo.className = 'logo-circle';
  logo.textContent = 'TS';

  const form = document.createElement('div');
  form.className = 'form mt-3';

  const fields = [
    { key: 'name', label: 'shop_name' },
    { key: 'owner_name', label: 'shop_owner' },
    { key: 'phone', label: 'shop_phone' },
    { key: 'address', label: 'shop_address' }
  ];
  const inputs = {};
  let selectedLogoPath = null;

  const logoUploadRow = document.createElement('div');
  logoUploadRow.className = 'form-field mt-3';
  const logoLabel = document.createElement('label');
  logoLabel.className = 'form-label';
  logoLabel.textContent = window.i18n.t('shop_logo');

  const uploadContainer = document.createElement('div');
  uploadContainer.className = 'upload-container';
  uploadContainer.innerHTML = `<span>Click to upload logo</span>`;

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.style.display = 'none';

  const imgPreview = document.createElement('img');
  imgPreview.className = 'preview-img';
  imgPreview.style.display = 'none';

  uploadContainer.onclick = () => fileInput.click();
  fileInput.onchange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        imgPreview.src = event.target.result;
        imgPreview.style.display = 'block';
        selectedLogoPath = await window.api.saveLogo(event.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  uploadContainer.appendChild(imgPreview);
  logoUploadRow.appendChild(logoLabel);
  logoUploadRow.appendChild(uploadContainer);
  form.appendChild(logoUploadRow);

  const btn = document.createElement('button');
  btn.className = 'btn btn-primary mt-3';
  btn.textContent = window.i18n.t('complete_setup');
  btn.onclick = async () => {
    if (!inputs.name.value.trim()) {
      alert(window.i18n.t('shop_name') + ' is required');
      return;
    }
    const payload = {
      name: inputs.name.value,
      owner_name: inputs.owner_name.value,
      phone: inputs.phone.value,
      address: inputs.address.value,
      logo_path: selectedLogoPath
    };
    const shop = await window.api.saveShop(payload);
    state.shop = shop;
    render();
  };


  card.appendChild(logo);
  card.appendChild(title);
  card.appendChild(subtitle);
  card.appendChild(form);
  card.appendChild(btn);

  wrapper.appendChild(card);
  return wrapper;
}

function renderInitialAdminSetup() {
  const wrapper = document.createElement('div');
  wrapper.className = 'login-wrapper';

  const card = document.createElement('div');
  card.className = 'login-card';

  const title = document.createElement('div');
  title.className = 'login-title';
  title.textContent = 'Create Super Admin';

  const subtitle = document.createElement('div');
  subtitle.className = 'login-subtitle';
  subtitle.textContent =
    'First time setup — create the main Super Admin account.';

  const form = document.createElement('div');
  form.className = 'form mt-3';

  const fields = [
    { key: 'name', label: 'user_name' },
    { key: 'username', label: 'username' },
    { key: 'password', label: 'password', type: 'password' }
  ];

  const inputs = {};
  fields.forEach((f) => {
    const row = document.createElement('div');
    row.className = 'form-field';
    const lbl = document.createElement('label');
    lbl.className = 'form-label';
    lbl.textContent = window.i18n.t(f.label);
    const input = document.createElement('input');
    input.className = 'form-input';
    input.type = f.type || 'text';
    inputs[f.key] = input;
    row.appendChild(lbl);
    row.appendChild(input);
    form.appendChild(row);
  });

  const btn = document.createElement('button');
  btn.className = 'btn btn-primary mt-3';
  btn.textContent = window.i18n.t('save');
  btn.onclick = async () => {
    if (!inputs.name.value.trim() || !inputs.username.value.trim() || !inputs.password.value) {
      alert('All fields are required');
      return;
    }
    await window.api.createUser({
      name: inputs.name.value,
      username: inputs.username.value,
      password: inputs.password.value,
      role: 'admin'
    });
    state.hasUsers = true;
    render();
  };

  card.appendChild(title);
  card.appendChild(subtitle);
  card.appendChild(form);
  card.appendChild(btn);

  wrapper.appendChild(card);
  return wrapper;
}

function renderLogin() {
  const wrapper = document.createElement('div');
  wrapper.className = 'login-wrapper';

  const card = document.createElement('div');
  card.className = 'login-card';

  const logo = document.createElement('div');
  logo.className = 'logo-circle';
  if (state.shop?.logo_path) {
    const img = document.createElement('img');
    img.src = `file://${state.shop.logo_path}`;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.borderRadius = '50%';
    img.style.objectFit = 'cover';
    logo.innerHTML = '';
    logo.appendChild(img);
  } else {
    logo.textContent = (state.shop?.name || 'TS').slice(0, 2).toUpperCase();
  }


  const title = document.createElement('div');
  title.className = 'login-title';
  title.textContent = window.i18n.t('login_title');

  const subtitle = document.createElement('div');
  subtitle.className = 'login-subtitle';
  subtitle.textContent = window.i18n.t('login_subtitle');

  const form = document.createElement('div');
  form.className = 'form mt-3';

  const usernameRow = document.createElement('div');
  usernameRow.className = 'form-field';
  const usernameLabel = document.createElement('label');
  usernameLabel.className = 'form-label';
  usernameLabel.textContent = window.i18n.t('username');
  const usernameInput = document.createElement('input');
  usernameInput.className = 'form-input';
  usernameRow.appendChild(usernameLabel);
  usernameRow.appendChild(usernameInput);

  const passwordRow = document.createElement('div');
  passwordRow.className = 'form-field';
  const passwordLabel = document.createElement('label');
  passwordLabel.className = 'form-label';
  passwordLabel.textContent = window.i18n.t('password');
  const passwordInput = document.createElement('input');
  passwordInput.className = 'form-input';
  passwordInput.type = 'password';
  passwordRow.appendChild(passwordLabel);
  passwordRow.appendChild(passwordInput);

  const error = document.createElement('div');
  error.className = 'error-text';

  const btn = document.createElement('button');
  btn.className = 'btn btn-primary mt-3';
  btn.textContent = window.i18n.t('login');
  btn.onclick = async () => {
    if (!usernameInput.value.trim() || !passwordInput.value) {
      error.textContent = 'Please enter username and password';
      return;
    }
    const res = await window.api.login({
      username: usernameInput.value,
      password: passwordInput.value
    });
    if (!res.success) {
      error.textContent = res.message || 'Error';
      return;
    }
    setUser(res.user);
  };

  form.appendChild(usernameRow);
  form.appendChild(passwordRow);

  card.appendChild(logo);
  card.appendChild(title);
  card.appendChild(subtitle);
  card.appendChild(form);
  card.appendChild(btn);
  card.appendChild(error);

  wrapper.appendChild(card);
  return wrapper;
}

function renderAppShell() {
  const shell = document.createElement('div');
  shell.className = 'app-shell';

  const sidebar = document.createElement('div');
  sidebar.className = 'sidebar';

  const header = document.createElement('div');
  header.className = 'sidebar-header';
  const logo = document.createElement('div');
  logo.className = 'sidebar-logo';
  logo.textContent = (state.shop?.name || 'TS').slice(0, 2).toUpperCase();
  const title = document.createElement('div');
  title.className = 'sidebar-title';
  title.textContent = state.shop?.name || window.i18n.t('app_title');
  header.appendChild(logo);
  header.appendChild(title);

  const navMainTitle = document.createElement('div');
  navMainTitle.className = 'nav-section-title';
  navMainTitle.textContent = 'MAIN';

  const navItems = [
    'dashboard',
    'pos',
    'clients',
    'orders',
    'payments',
    'reports'
  ];

  const navMain = document.createElement('div');
  navItems.forEach((key) => {
    const item = document.createElement('div');
    item.className = 'nav-item' + (state.currentView === key ? ' active' : '');
    item.textContent = window.i18n.t(key);
    item.onclick = () => setView(key);
    navMain.appendChild(item);
  });

  const navAdminTitle = document.createElement('div');
  navAdminTitle.className = 'nav-section-title';
  navAdminTitle.textContent = 'ADMIN';

  const navSettings = document.createElement('div');
  navSettings.className =
    'nav-item' + (state.currentView === 'settings' ? ' active' : '');
  navSettings.textContent = window.i18n.t('settings');
  navSettings.onclick = () => setView('settings');

  if (state.currentUser?.role === 'admin') {
    const navUsers = document.createElement('div');
    navUsers.className =
      'nav-item' + (state.currentView === 'users' ? ' active' : '');
    navUsers.textContent = window.i18n.t('users');
    navUsers.onclick = () => setView('users');
    sidebar.appendChild(header);
    sidebar.appendChild(navMainTitle);
    sidebar.appendChild(navMain);
    sidebar.appendChild(navAdminTitle);
    sidebar.appendChild(navUsers);
    sidebar.appendChild(navSettings);
  } else {
    sidebar.appendChild(header);
    sidebar.appendChild(navMainTitle);
    sidebar.appendChild(navMain);
    sidebar.appendChild(navAdminTitle);
    sidebar.appendChild(navSettings);
  }

  const footer = document.createElement('div');
  footer.className = 'sidebar-footer mt-4';
  footer.innerHTML = `
    <div>${state.currentUser.name} (${window.i18n.t(state.currentUser.role)})</div>
    <div style="margin-top:6px;">
      <span class="badge" style="cursor:pointer;" data-lang="en">${window.i18n.t(
    'english'
  )}</span>
      <span class="badge" style="cursor:pointer;margin-left:4px;" data-lang="ur">${window.i18n.t(
    'urdu'
  )}</span>
    </div>
    <button class="btn btn-outline mt-3" id="btn-logout">${window.i18n.t(
    'logout'
  )}</button>
  `;
  sidebar.appendChild(footer);

  const mainArea = document.createElement('div');
  mainArea.className = 'main-area';

  const topBar = document.createElement('div');
  topBar.className = 'top-bar';
  const topTitle = document.createElement('div');
  topTitle.className = 'top-bar-title';
  topTitle.textContent = window.i18n.t(state.currentView);
  const topRight = document.createElement('div');
  topRight.className = 'top-bar-right';
  const shopTag = document.createElement('span');
  shopTag.className = 'tag';
  shopTag.textContent = state.shop?.name || '';
  topRight.appendChild(shopTag);
  topBar.appendChild(topTitle);
  topBar.appendChild(topRight);

  mainArea.appendChild(topBar);

  if (state.currentView === 'dashboard') {
    mainArea.appendChild(renderDashboard());
  } else if (state.currentView === 'pos') {
    mainArea.appendChild(renderPOS());
  } else if (state.currentView === 'clients') {
    mainArea.appendChild(renderClients());
  } else if (state.currentView === 'orders') {
    mainArea.appendChild(renderOrders());
  } else if (state.currentView === 'payments') {
    mainArea.appendChild(renderPayments());
  } else if (state.currentView === 'reports') {
    mainArea.appendChild(renderReports());
  } else if (state.currentView === 'settings') {
    mainArea.appendChild(renderSettings());
  } else if (state.currentView === 'users') {
    mainArea.appendChild(renderUsers());
  }

  shell.appendChild(sidebar);
  shell.appendChild(mainArea);

  // attach listeners after DOM assembled
  shell.querySelectorAll('.badge[data-lang]').forEach((el) => {
    el.addEventListener('click', () => {
      const lang = el.getAttribute('data-lang');
      setLang(lang);
    });
  });
  const logoutBtn = shell.querySelector('#btn-logout');
  if (logoutBtn) {
    logoutBtn.onclick = () => {
      state.currentUser = null;
      render();
    };
  }

  return shell;
}

function renderDashboard() {
  const container = document.createElement('div');

  const statsGrid = document.createElement('div');
  statsGrid.className = 'grid grid-4';

  const statKeys = [
    'totalClients',
    'activeOrders',
    'deliveredOrders',
    'pendingPayments'
  ];

  const labels = {
    totalClients: 'total_clients',
    activeOrders: 'active_orders',
    deliveredOrders: 'delivered_orders',
    pendingPayments: 'pending_payments'
  };

  window.api.getDashboardMetrics().then((m) => {
    statsGrid.innerHTML = '';
    statKeys.forEach((k) => {
      const card = document.createElement('div');
      card.className = 'card';
      const label = document.createElement('div');
      label.className = 'stat-label';
      label.textContent = window.i18n.t(labels[k]);
      const value = document.createElement('div');
      value.className = 'stat-value';
      value.textContent = m[k] ?? 0;
      card.appendChild(label);
      card.appendChild(value);
      statsGrid.appendChild(card);
    });
  });

  const lowerGrid = document.createElement('div');
  lowerGrid.className = 'grid';
  lowerGrid.style.gridTemplateColumns = '2fr 1.4fr';
  lowerGrid.style.marginTop = '16px';

  const recentOrdersCard = document.createElement('div');
  recentOrdersCard.className = 'card';
  recentOrdersCard.innerHTML = `<div class="card-header"><div class="card-title">${window.i18n.t(
    'recent_orders'
  )}</div></div><div class="card-body"><table class="table"><thead><tr><th>${window.i18n.t(
    'client_name'
  )}</th><th>${window.i18n.t('status')}</th><th>${window.i18n.t(
    'delivery_date'
  )}</th></tr></thead><tbody id="recent-orders-body"></tbody></table></div>`;

  const recentClientsCard = document.createElement('div');
  recentClientsCard.className = 'card';
  recentClientsCard.innerHTML = `<div class="card-header"><div class="card-title">${window.i18n.t(
    'recent_clients'
  )}</div></div><div class="card-body"><table class="table"><thead><tr><th>${window.i18n.t(
    'client_name'
  )}</th><th>${window.i18n.t('phone')}</th></tr></thead><tbody id="recent-clients-body"></tbody></table></div>`;

  lowerGrid.appendChild(recentOrdersCard);
  lowerGrid.appendChild(recentClientsCard);

  container.appendChild(statsGrid);
  container.appendChild(lowerGrid);

  window.api.listOrders({}).then((orders) => {
    const body = container.querySelector('#recent-orders-body');
    if (!body) return;
    body.innerHTML = '';
    orders.slice(0, 5).forEach((o) => {
      const tr = document.createElement('tr');
      const tdClient = document.createElement('td');
      tdClient.textContent = `${o.client_name} (${o.client_code})`;
      const tdStatus = document.createElement('td');
      const pill = document.createElement('span');
      pill.className =
        'pill ' +
        (o.status === 'pending'
          ? 'pill-yellow'
          : o.status === 'ready'
            ? 'pill-blue'
            : 'pill-green');
      pill.textContent = window.i18n.t(o.status);
      tdStatus.appendChild(pill);
      const tdDate = document.createElement('td');
      tdDate.textContent = o.delivery_date || '-';
      tr.appendChild(tdClient);
      tr.appendChild(tdStatus);
      tr.appendChild(tdDate);
      body.appendChild(tr);
    });
  });

  window.api.listClients({}).then((clients) => {
    const body = container.querySelector('#recent-clients-body');
    if (!body) return;
    body.innerHTML = '';
    clients.slice(0, 5).forEach((c) => {
      const tr = document.createElement('tr');
      const tdName = document.createElement('td');
      tdName.textContent = `${c.name} (${c.client_code})`;
      const tdPhone = document.createElement('td');
      tdPhone.textContent = c.phone || '-';
      tr.appendChild(tdName);
      tr.appendChild(tdPhone);
      body.appendChild(tr);
    });
  });

  return container;
}

function renderClients() {
  const container = document.createElement('div');

  const toolbar = document.createElement('div');
  toolbar.className = 'toolbar';
  const left = document.createElement('div');
  const search = document.createElement('input');
  search.className = 'search-input';
  search.placeholder = window.i18n.t('search');
  left.appendChild(search);
  const right = document.createElement('div');
  const addBtn = document.createElement('button');
  addBtn.className = 'btn btn-primary';
  addBtn.textContent = window.i18n.t('add_client');
  right.appendChild(addBtn);
  toolbar.appendChild(left);
  toolbar.appendChild(right);

  const listCard = document.createElement('div');
  listCard.className = 'card mt-3';
  listCard.innerHTML = `<div class="card-body">
    <table class="table">
      <thead>
        <tr>
          <th>${window.i18n.t('client_code')}</th>
          <th>${window.i18n.t('client_name')}</th>
          <th>${window.i18n.t('phone')}</th>
          <th>${window.i18n.t('address')}</th>
        </tr>
      </thead>
      <tbody id="clients-body"></tbody>
    </table>
  </div>`;

  const sideCard = document.createElement('div');
  sideCard.className = 'card mt-3';
  sideCard.id = 'client-detail-card';

  container.appendChild(toolbar);
  container.appendChild(listCard);
  container.appendChild(sideCard);

  async function loadClients(q) {
    const clients = await window.api.listClients({ query: q || '' });
    const body = listCard.querySelector('#clients-body');
    body.innerHTML = '';
    clients.forEach((c) => {
      const tr = document.createElement('tr');
      tr.style.cursor = 'pointer';
      tr.onclick = () => showClientDetail(c);
      tr.innerHTML = `
        <td>${c.client_code}</td>
        <td>${c.name}</td>
        <td>${c.phone || '-'}</td>
        <td>${c.address || '-'}</td>
      `;
      body.appendChild(tr);
    });
  }

  function showClientDetail(client) {
    const card = container.querySelector('#client-detail-card');
    card.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'card-header';
    const title = document.createElement('div');
    title.className = 'card-title';
    title.textContent = `${client.name} (${client.client_code})`;
    const actions = document.createElement('div');
    const pdfBtn = document.createElement('button');
    pdfBtn.className = 'btn btn-outline';
    pdfBtn.textContent = 'PDF';
    pdfBtn.onclick = () => window.api.generateClientReport(client.id);
    actions.appendChild(pdfBtn);
    header.appendChild(title);
    header.appendChild(actions);
    const body = document.createElement('div');
    body.className = 'card-body';
    body.innerHTML = `
      <div class="grid grid-2">
        <div>
          <div>${window.i18n.t('phone')}: ${client.phone || '-'}</div>
          <div>${window.i18n.t('address')}: ${client.address || '-'}</div>
          <div class="mt-2"><strong>${window.i18n.t('notes')}:</strong> ${client.notes || ''}</div>
        </div>
        <div id="client-balance-container" style="text-align:right;">
           <div class="stat-label">${window.i18n.t('total_balance')}</div>
           <div class="stat-value" id="client-total-balance">Rs 0</div>
        </div>
      </div>
      <div class="mt-3"><strong>${window.i18n.t('measurements')}</strong></div>
      <div id="measurement-list" class="mt-2"></div>
    `;
    const btnRow = document.createElement('div');
    btnRow.className = 'mt-3';
    btnRow.style.display = 'flex';
    btnRow.style.gap = '8px';
    btnRow.style.flexWrap = 'wrap';

    const addMeasureBtn = document.createElement('button');
    addMeasureBtn.className = 'btn btn-primary';
    addMeasureBtn.textContent = window.i18n.t('add_measurement');
    addMeasureBtn.onclick = () => showMeasurementForm(client);

    const printLabelBtn = document.createElement('button');
    printLabelBtn.className = 'btn btn-outline';
    printLabelBtn.textContent = window.i18n.t('print_label');
    printLabelBtn.onclick = async () => {
      const orders = await window.api.listOrders({});
      const clientOrders = orders.filter(o => o.client_id === client.id && o.status !== 'delivered');
      const totalBalance = orders.filter(o => o.client_id === client.id).reduce((sum, o) => sum + (o.remaining || 0), 0);
      const mockOrder = {
        num_clothes: clientOrders.reduce((sum, o) => sum + o.num_clothes, 0),
        remaining: totalBalance
      };
      openThermalLabelWindow(state.shop, client, mockOrder);
    };

    const printMeasureBtn = document.createElement('button');
    printMeasureBtn.className = 'btn btn-outline';
    printMeasureBtn.textContent = 'Print Measurement';
    printMeasureBtn.onclick = async () => {
      const list = await window.api.listMeasurements(client.id);
      if (list && list.length > 0) {
        openThermalMeasurementWindow(state.shop, client, list[0]);
      } else {
        alert('No measurements found to print');
      }
    };

    btnRow.appendChild(addMeasureBtn);
    btnRow.appendChild(printLabelBtn);
    btnRow.appendChild(printMeasureBtn);
    body.appendChild(btnRow);
    card.appendChild(header);
    card.appendChild(body);

    window.api.listMeasurements(client.id).then((list) => {
      const mdiv = card.querySelector('#measurement-list');
      if (!mdiv) return;
      mdiv.innerHTML = '';
      if (list && list.length > 0) {
        const m = list[0];
        const mGrid = document.createElement('div');
        mGrid.className = 'grid grid-3 mt-2';
        mGrid.style.background = '#f8fafc';
        mGrid.style.padding = '12px';
        mGrid.style.borderRadius = '8px';
        
        const fields = [
          'shoulder', 'chest', 'waist', 'arm_length', 'neck', 'shirt_length', 'trouser_length'
        ];
        
        fields.forEach(f => {
          const item = document.createElement('div');
          item.innerHTML = `<div style="font-size:11px; color:#64748b;">${window.i18n.t(f)}</div><div style="font-weight:600;">${m[f] || '-'}</div>`;
          mGrid.appendChild(item);
        });
        
        mdiv.appendChild(mGrid);
        if (m.notes) {
          const notesDiv = document.createElement('div');
          notesDiv.className = 'mt-2 text-muted';
          notesDiv.style.fontSize = '12px';
          notesDiv.textContent = `Notes: ${m.notes}`;
          mdiv.appendChild(notesDiv);
        }
      } else {
        mdiv.innerHTML = `<div class="text-muted">No measurements recorded yet.</div>`;
      }
    });
  }

  async function showMeasurementForm(client) {
    // Pre-fill with existing measurements if any
    const existingList = await window.api.listMeasurements(client.id);
    const existing = existingList && existingList.length > 0 ? existingList[0] : null;

    const card = container.querySelector('#client-detail-card');
    const formCard = document.createElement('div');
    formCard.className = 'card mt-3';
    const body = document.createElement('div');
    body.className = 'card-body';
    body.innerHTML = `<div class="card-title">${existing ? window.i18n.t('edit') + ' ' : window.i18n.t('add_measurement') + ' - '}${client.name}</div>`;

    const form = document.createElement('div');
    form.className = 'form mt-2';

    // Use a 2-column grid for the measurement inputs
    const mGrid = document.createElement('div');
    mGrid.className = 'grid grid-2';
    mGrid.style.gap = '8px';

    const fields = [
      'shoulder',
      'chest',
      'waist',
      'arm_length',
      'neck',
      'shirt_length',
      'trouser_length'
    ];
    const inputs = {};
    fields.forEach((f) => {
      const row = document.createElement('div');
      row.className = 'form-field';
      const lbl = document.createElement('label');
      lbl.className = 'form-label';
      lbl.textContent = window.i18n.t(f);
      const input = document.createElement('input');
      input.className = 'form-input';
      input.type = 'number';
      // Pre-fill from existing record
      if (existing && existing[f] != null) input.value = existing[f];
      inputs[f] = input;
      row.appendChild(lbl);
      row.appendChild(input);
      mGrid.appendChild(row);
    });
    form.appendChild(mGrid);

    const notesRow = document.createElement('div');
    notesRow.className = 'form-field mt-2';
    const notesLbl = document.createElement('label');
    notesLbl.className = 'form-label';
    notesLbl.textContent = window.i18n.t('notes');
    const notesInput = document.createElement('textarea');
    notesInput.className = 'form-textarea';
    if (existing && existing.notes) notesInput.value = existing.notes;
    notesRow.appendChild(notesLbl);
    notesRow.appendChild(notesInput);
    form.appendChild(notesRow);

    const btn = document.createElement('button');
    btn.className = 'btn btn-primary mt-2';
    btn.textContent = window.i18n.t('save');
    btn.onclick = async () => {
      await window.api.addMeasurement({
        client_id: client.id,
        ...Object.fromEntries(
          fields.map((f) => [f, inputs[f].value ? Number(inputs[f].value) : null])
        ),
        notes: notesInput.value
      });
      showClientDetail(client);
    };

    body.appendChild(form);
    body.appendChild(btn);
    formCard.appendChild(body);
    card.appendChild(formCard);
  }

  search.addEventListener('input', () => loadClients(search.value));
  addBtn.onclick = () => showClientForm();

  async function showClientForm() {
    const form = document.createElement('div');
    form.className = 'form';

    const clientFields = [
      { key: 'name', label: 'client_name', type: 'text' },
      { key: 'phone', label: 'phone', type: 'text' },
      { key: 'address', label: 'address', type: 'text' },
      { key: 'notes', label: 'notes', type: 'textarea' },
      { key: 'special', label: 'Special Requirements', type: 'text' }
    ];

    const measureFields = [
      'shoulder', 'chest', 'waist', 'arm_length', 'neck', 'shirt_length', 'trouser_length'
    ];

    const inputs = {};

    clientFields.forEach(f => {
      const row = document.createElement('div');
      row.className = 'form-field';
      const lbl = document.createElement('label');
      lbl.className = 'form-label';
      lbl.textContent = window.i18n.t(f.label);
      let input;
      if (f.type === 'textarea') {
        input = document.createElement('textarea');
        input.className = 'form-textarea';
      } else {
        input = document.createElement('input');
        input.className = 'form-input';
        input.type = 'text';
      }
      inputs[f.key] = input;
      row.appendChild(lbl);
      row.appendChild(input);
      form.appendChild(row);
    });

    const mTitle = document.createElement('div');
    mTitle.className = 'card-title mt-3';
    mTitle.textContent = window.i18n.t('measurements');
    form.appendChild(mTitle);

    const mGrid = document.createElement('div');
    mGrid.className = 'grid grid-4 mt-2';

    measureFields.forEach(f => {
      const row = document.createElement('div');
      row.className = 'form-field';
      const lbl = document.createElement('label');
      lbl.className = 'form-label';
      lbl.textContent = window.i18n.t(f);
      const input = document.createElement('input');
      input.className = 'form-input';
      input.type = 'number';
      inputs[f] = input;
      row.appendChild(lbl);
      row.appendChild(input);
      mGrid.appendChild(row);
    });
    form.appendChild(mGrid);

    renderModal(window.i18n.t('add_client'), form, async () => {
      const name = inputs.name.value.trim();
      if (!name) {
        alert(window.i18n.t('client_name') + ' is required');
        return false;
      }

      const combinedNotes = `${inputs.notes.value}\n${inputs.special.value ? ('Special: ' + inputs.special.value) : ''}`.trim();

      const client = await window.api.createClient({
        name: name,
        phone: inputs.phone.value,
        address: inputs.address.value,
        notes: combinedNotes
      });

      // Add initial measurements
      await window.api.addMeasurement({
        client_id: client.id,
        ...Object.fromEntries(
          measureFields.map(f => [f, inputs[f].value ? Number(inputs[f].value) : null])
        ),
        notes: 'Initial registration'
      });

      loadClients(search.value);
    });
  }


  loadClients('');
  return container;
}

function renderOrders() {
  const container = document.createElement('div');

  const toolbar = document.createElement('div');
  toolbar.className = 'toolbar';
  const left = document.createElement('div');
  const statusSelect = document.createElement('select');
  statusSelect.className = 'form-select';
  statusSelect.innerHTML = `
    <option value="">${window.i18n.t('status')}</option>
    <option value="pending">${window.i18n.t('pending')}</option>
    <option value="ready">${window.i18n.t('ready')}</option>
    <option value="delivered">${window.i18n.t('delivered')}</option>
  `;
  left.appendChild(statusSelect);
  const right = document.createElement('div');
  const newBtn = document.createElement('button');
  newBtn.className = 'btn btn-primary';
  newBtn.textContent = window.i18n.t('new_order');
  right.appendChild(newBtn);
  toolbar.appendChild(left);
  toolbar.appendChild(right);

  const card = document.createElement('div');
  card.className = 'card mt-3';
  card.innerHTML = `<div class="card-body">
    <table class="table">
      <thead>
        <tr>
          <th>${window.i18n.t('client_name')}</th>
          <th>${window.i18n.t('cloth_type')}</th>
          <th>${window.i18n.t('num_clothes')}</th>
          <th>${window.i18n.t('status')}</th>
          <th>${window.i18n.t('remaining')}</th>
        </tr>
      </thead>
      <tbody id="orders-body"></tbody>
    </table>
  </div>`;

  container.appendChild(toolbar);
  container.appendChild(card);

  async function loadOrders() {
    const status = statusSelect.value || undefined;
    const orders = await window.api.listOrders({ status });
    const body = card.querySelector('#orders-body');
    body.innerHTML = '';
    orders.forEach((o) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${o.client_name} (${o.client_code})</td>
        <td>${o.cloth_type}</td>
        <td>${o.delivered_clothes || 0} / ${o.num_clothes}</td>
        <td><span class="pill ${o.status === 'pending'
          ? 'pill-yellow'
          : o.status === 'ready'
            ? 'pill-blue'
            : 'pill-green'
        }">${window.i18n.t(o.status)}</span></td>
        <td>${o.remaining}</td>
      `;
      body.appendChild(tr);
    });
  }

  statusSelect.onchange = loadOrders;
  newBtn.onclick = async () => {
    if (!state.currentUser || (state.currentUser.role !== 'admin' && state.currentUser.role !== 'employee')) {
      return;
    }

    const modalContent = document.createElement('div');
    modalContent.className = 'form';

    const clientSearchRow = document.createElement('div');
    clientSearchRow.className = 'form-field';
    clientSearchRow.innerHTML = `<label class="form-label">Client (Name/Phone/ID)</label>`;
    const clientInput = document.createElement('input');
    clientInput.className = 'form-input';
    clientInput.setAttribute('list', 'client-suggestions');
    
    const datalist = document.createElement('datalist');
    datalist.id = 'client-suggestions';
    
    clientInput.oninput = async () => {
      const q = clientInput.value.trim();
      if (q.length < 2) return;
      const clients = await window.api.listClients({ query: q });
      datalist.innerHTML = '';
      clients.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.client_code;
        opt.textContent = `${c.name} | ${c.phone || ''} | ${c.client_code}`;
        datalist.appendChild(opt);
      });
    };

    clientSearchRow.appendChild(clientInput);
    clientSearchRow.appendChild(datalist);
    modalContent.appendChild(clientSearchRow);

    const fields = [
      { key: 'cloth_type', label: 'cloth_type', type: 'text' },
      { key: 'num_clothes', label: 'num_clothes', type: 'number', val: '1' },
      { key: 'price_per_unit', label: 'price_per_unit', type: 'number', val: '0' },
      { key: 'advance', label: 'advance', type: 'number', val: '0' },
      { key: 'delivery_date', label: 'delivery_date', type: 'date' }
    ];

    const inputs = {};
    fields.forEach(f => {
      const row = document.createElement('div');
      row.className = 'form-field';
      row.innerHTML = `<label class="form-label">${window.i18n.t(f.label)}</label>`;
      const input = document.createElement('input');
      input.className = 'form-input';
      input.type = f.type;
      if (f.val) input.value = f.val;
      inputs[f.key] = input;
      row.appendChild(input);
      modalContent.appendChild(row);
    });

    renderModal(window.i18n.t('new_order'), modalContent, async () => {
      const clientQuery = clientInput.value.trim();
      const clients = await window.api.listClients({ query: clientQuery || '' });
      if (!clients.length) {
        alert('Client not found');
        return false;
      }
      const client = clients[0];

      const cloth_type = inputs.cloth_type.value.trim();
      const num_clothes = Number(inputs.num_clothes.value);
      const price_per_unit = Number(inputs.price_per_unit.value);

      if (!cloth_type || !num_clothes || !price_per_unit) {
        alert('Please fill all required fields');
        return false;
      }

      const order = await window.api.createOrder({
        client_id: client.id,
        cloth_type,
        num_clothes,
        price_per_unit,
        advance: Number(inputs.advance.value),
        delivery_date: inputs.delivery_date.value || null
      });

      // Since confirm() is not great in Electron, we'll just show a custom message or just print
      // But for now, we'll implement a simple print call or another modal?
      // Let's just print for now if it's common
      openThermalLabelWindow(state.shop, client, order);
      loadOrders();
    });
  };


  loadOrders();
  return container;
}

function renderPayments() {
  const container = document.createElement('div');

  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `<div class="card-header"><div class="card-title">${window.i18n.t(
    'pending_payments'
  )}</div></div><div class="card-body">
    <table class="table">
      <thead>
        <tr>
          <th>${window.i18n.t('client_name')}</th>
          <th>${window.i18n.t('amount')}</th>
          <th>${window.i18n.t('remaining')}</th>
          <th></th>
        </tr>
      </thead>
      <tbody id="payments-body"></tbody>
    </table>
  </div>`;

  container.appendChild(card);

  async function loadPayments() {
    const list = await window.api.listPendingPayments();
    const body = card.querySelector('#payments-body');
    body.innerHTML = '';
    list.forEach((o) => {
      const tr = document.createElement('tr');
      const tdClient = document.createElement('td');
      tdClient.textContent = `${o.client_name} (${o.client_code})`;
      const tdAmount = document.createElement('td');
      tdAmount.textContent = o.total_price;
      const tdRemaining = document.createElement('td');
      tdRemaining.textContent = o.remaining;
      const tdAction = document.createElement('td');
      const btn = document.createElement('button');
      btn.className = 'btn btn-primary';
      btn.textContent = window.i18n.t('record_payment');
      btn.onclick = async () => {
        const modalContent = document.createElement('div');
        modalContent.className = 'form';
        modalContent.innerHTML = `<div class="form-field">
          <label class="form-label">${window.i18n.t('amount')}</label>
          <input type="number" class="form-input" id="pay-amount" value="${o.remaining}">
        </div>`;

        renderModal(window.i18n.t('record_payment'), modalContent, async () => {
          const amount = Number(modalContent.querySelector('#pay-amount').value);
          if (!amount) return false;
          await window.api.recordPayment({ order_id: o.id, amount });
          loadPayments();
        });
      };

      tdAction.appendChild(btn);
      tr.appendChild(tdClient);
      tr.appendChild(tdAmount);
      tr.appendChild(tdRemaining);
      tr.appendChild(tdAction);
      body.appendChild(tr);
    });
  }

  loadPayments();
  return container;
}

function renderReports() {
  const container = document.createElement('div');
  const card = document.createElement('div');
  card.className = 'card';
  const body = document.createElement('div');
  body.className = 'card-body';

  const title = document.createElement('div');
  title.className = 'card-title';
  title.textContent = window.i18n.t('reports');

  const btnDaily = document.createElement('button');
  btnDaily.className = 'btn btn-outline mt-3';
  btnDaily.textContent = 'Daily Orders (PDF)';
  btnDaily.onclick = () => window.api.generateDailyOrdersReport();

  const btnMonthly = document.createElement('button');
  btnMonthly.className = 'btn btn-outline mt-3';
  btnMonthly.style.marginLeft = '8px';
  btnMonthly.textContent = 'Monthly Income (PDF)';
  btnMonthly.onclick = () => {
    const now = new Date();
    window.api.generateMonthlyIncomeReport({
      year: now.getFullYear(),
      month: now.getMonth() + 1
    });
  };

  const btnPending = document.createElement('button');
  btnPending.className = 'btn btn-outline mt-3';
  btnPending.style.marginLeft = '8px';
  btnPending.textContent = 'Pending Payments (PDF)';
  btnPending.onclick = () => window.api.generatePendingPaymentsReport();

  body.appendChild(title);
  body.appendChild(btnDaily);
  body.appendChild(btnMonthly);
  body.appendChild(btnPending);

  card.appendChild(body);
  container.appendChild(card);
  return container;
}

function renderSettings() {
  const container = document.createElement('div');
  const card = document.createElement('div');
  card.className = 'card';

  const body = document.createElement('div');
  body.className = 'card-body';

  const title = document.createElement('div');
  title.className = 'card-title';
  title.textContent = window.i18n.t('settings');

  const langField = document.createElement('div');
  langField.className = 'form-field mt-3';
  const langLabel = document.createElement('label');
  langLabel.className = 'form-label';
  langLabel.textContent = window.i18n.t('app_language');
  const langSelect = document.createElement('select');
  langSelect.id = 'lang-select';
  langSelect.className = 'form-select';
  langSelect.innerHTML = `
    <option value="en">${window.i18n.t('english')}</option>
    <option value="ur">${window.i18n.t('urdu')}</option>
  `;
  langField.appendChild(langLabel);
  langField.appendChild(langSelect);

  body.appendChild(title);
  body.appendChild(langField);

  if (state.currentUser.role === 'admin') {
    const restoreBtn = document.createElement('button');
    restoreBtn.className = 'btn btn-outline mt-3';
    restoreBtn.id = 'btn-restore';
    restoreBtn.textContent = window.i18n.t('restore_backup');
    restoreBtn.onclick = async () => {
      await window.api.restoreBackup();
      alert('Backup restored. Please restart the app.');
    };
    body.appendChild(restoreBtn);
  }

  card.appendChild(body);
  container.appendChild(card);

  langSelect.value = state.lang;
  langSelect.onchange = () => {
    setLang(langSelect.value);
  };

  return container;
}

function renderUsers() {
  const container = document.createElement('div');

  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `
    <div class="card-header">
      <div class="card-title">${window.i18n.t('users')}</div>
      <button class="btn btn-primary" id="btn-add-user">${window.i18n.t(
    'add_user'
  )}</button>
    </div>
    <div class="card-body">
      <table class="table">
        <thead>
          <tr>
            <th>${window.i18n.t('user_name')}</th>
            <th>${window.i18n.t('username')}</th>
            <th>${window.i18n.t('role')}</th>
            <th>${window.i18n.t('status')}</th>
          </tr>
        </thead>
        <tbody id="users-body"></tbody>
      </table>
    </div>
  `;

  container.appendChild(card);

  async function loadUsers() {
    const list = await window.api.listUsers();
    const body = card.querySelector('#users-body');
    body.innerHTML = '';
    list.forEach((u) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${u.name}</td>
        <td>${u.username}</td>
        <td>${window.i18n.t(u.role)}</td>
        <td>${u.active ? 'Active' : 'Inactive'}</td>
      `;
      body.appendChild(tr);
    });
  }

  const addBtn = card.querySelector('#btn-add-user');
  addBtn.onclick = async () => {
    if (!state.currentUser || state.currentUser.role !== 'admin') return;
    const name = prompt(window.i18n.t('user_name') + ':');
    const username = prompt(window.i18n.t('username') + ':');
    const password = prompt(window.i18n.t('user_password') + ':');
    const role = prompt('Role (admin/employee):', 'employee') || 'employee';
    if (!name || !username || !password) return;
    await window.api.createUser({ name, username, password, role });
    loadUsers();
  };

  loadUsers();
  return container;
}

async function openThermalLabelWindow(shop, client, order) {
  const shopName = (shop && shop.name) || 'Tailor Shop';
  const remaining = order.remaining || 0;
  const statusLine = remaining > 0 ? `Remaining: Rs ${remaining}` : 'PAID';

  // Auto-promote pending order to ready when printing label
  if (order.id && order.status === 'pending') {
    try {
      await window.api.updateOrder({ id: order.id, status: 'ready' });
    } catch (e) {
      console.warn('Could not auto-update order status:', e);
    }
  }
  
  const html = `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Label - ${client.client_code}</title>
    <style>
      @page {
        size: 80mm auto;
        margin: 4mm;
      }
      body {
        font-family: 'Inter', -apple-system, sans-serif;
        font-size: 13px;
        margin: 0;
        padding: 0;
      }
      .label-container {
        width: 72mm;
        border: 2px solid #000;
        padding: 10px;
        box-sizing: border-box;
        border-radius: 4px;
      }
      .shop-header {
        text-align: center;
        margin-bottom: 12px;
        border-bottom: 2px solid #000;
        padding-bottom: 8px;
      }
      .shop-name {
        font-weight: 900;
        font-size: 20px;
        text-transform: uppercase;
        letter-spacing: 1px;
      }
      .shop-phone {
        font-size: 11px;
        color: #444;
        margin-top: 2px;
      }
      .id-section {
        text-align: center;
        margin: 12px 0;
        padding: 8px;
        background: #111;
        color: #fff;
        border-radius: 3px;
      }
      .id-label {
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 2px;
        opacity: 0.7;
      }
      .client-id {
        font-size: 34px;
        font-weight: 900;
        letter-spacing: 3px;
      }
      .info-row {
        margin: 6px 0;
        display: flex;
        justify-content: space-between;
        font-size: 13px;
      }
      .info-label {
        font-weight: 700;
        color: #333;
      }
      .footer-section {
        margin-top: 12px;
        border-top: 2px solid #000;
        padding-top: 8px;
        text-align: center;
        font-weight: 900;
        font-size: 18px;
        color: ${remaining > 0 ? '#c00' : '#006600'};
      }
      .qty-badge {
        display: inline-block;
        background: #eee;
        border: 1px solid #ccc;
        border-radius: 3px;
        padding: 2px 8px;
        font-weight: 700;
      }
    </style>
  </head>
  <body onload="window.print()">
    <div class="label-container">
      <div class="shop-header">
        <div class="shop-name">${shopName}</div>
        <div class="shop-phone">${shop && shop.phone ? shop.phone : ''}</div>
      </div>
      <div class="id-section">
        <div class="id-label">CLIENT ID</div>
        <div class="client-id">${client.client_code}</div>
      </div>
      <div class="info-row">
        <span class="info-label">Name:</span>
        <span>${client.name}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Phone:</span>
        <span>${client.phone || '-'}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Clothes:</span>
        <span class="qty-badge">${order.num_clothes}</span>
      </div>
      <div class="footer-section">
        ${statusLine}
      </div>
    </div>
  </body>
</html>`;
  const win = window.open('', '_blank', 'width=400,height=600');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}

function openThermalMeasurementWindow(shop, client, m) {
  const shopName = (shop && shop.name) || 'Tailor Shop';
  const fields = [
    { key: 'shoulder',      label: 'Shoulder' },
    { key: 'chest',         label: 'Chest' },
    { key: 'waist',         label: 'Waist' },
    { key: 'arm_length',    label: 'Arm Length' },
    { key: 'neck',          label: 'Neck' },
    { key: 'shirt_length',  label: 'Shirt Length' },
    { key: 'trouser_length',label: 'Trouser Length' },
  ];
  const rows = fields.map(f =>
    `<div class="m-row">
       <span class="m-label">${f.label}</span>
       <span class="m-value">${m[f.key] != null ? m[f.key] + ' in' : '-'}</span>
     </div>`
  ).join('');

  const html = `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Measurements - ${client.client_code}</title>
    <style>
      @page { size: 80mm auto; margin: 4mm; }
      body { font-family: -apple-system, sans-serif; font-size: 13px; margin: 0; padding: 0; }
      .container { width: 72mm; border: 2px solid #000; padding: 10px; box-sizing: border-box; border-radius: 4px; }
      .shop-header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 8px; margin-bottom: 10px; }
      .shop-name { font-size: 18px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; }
      .id-block { text-align: center; background: #111; color: #fff; padding: 6px; border-radius: 3px; margin-bottom: 10px; }
      .id-label { font-size: 10px; letter-spacing: 2px; opacity: 0.7; }
      .client-id { font-size: 28px; font-weight: 900; letter-spacing: 2px; }
      .client-info { font-size: 12px; margin-bottom: 10px; }
      .client-info div { margin: 2px 0; }
      .section-title { font-weight: 700; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; border-bottom: 1px solid #ccc; padding-bottom: 3px; margin-bottom: 6px; color: #555; }
      .m-row { display: flex; justify-content: space-between; padding: 3px 0; border-bottom: 1px dotted #e0e0e0; font-size: 12px; }
      .m-label { color: #444; }
      .m-value { font-weight: 700; }
      .notes { margin-top: 8px; font-size: 11px; color: #555; border-top: 1px solid #ccc; padding-top: 6px; }
    </style>
  </head>
  <body onload="window.print()">
    <div class="container">
      <div class="shop-header">
        <div class="shop-name">${shopName}</div>
      </div>
      <div class="id-block">
        <div class="id-label">CLIENT ID</div>
        <div class="client-id">${client.client_code}</div>
      </div>
      <div class="client-info">
        <div><strong>Name:</strong> ${client.name}</div>
        <div><strong>Phone:</strong> ${client.phone || '-'}</div>
      </div>
      <div class="section-title">Measurements</div>
      ${rows}
      ${m.notes ? `<div class="notes"><strong>Notes:</strong> ${m.notes}</div>` : ''}
    </div>
  </body>
</html>`;
  const win = window.open('', '_blank', 'width=400,height=700');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}

function renderPOS() {
  const container = document.createElement('div');
  container.className = 'pos-container';

  const searchCard = document.createElement('div');
  searchCard.className = 'card';
  searchCard.innerHTML = `
    <div class="card-body">
      <div class="form-field">
        <label class="form-label">${window.i18n.t('search_client_pos')}</label>
        <div style="display:flex; gap:8px;">
          <input type="text" class="form-input" id="pos-search-input" autofocus>
          <button class="btn btn-primary" id="pos-search-btn">${window.i18n.t('search')}</button>
        </div>
      </div>
    </div>
  `;
  container.appendChild(searchCard);

  const resultsArea = document.createElement('div');
  resultsArea.className = 'mt-3';
  resultsArea.id = 'pos-results-area';
  container.appendChild(resultsArea);

  const searchInput = searchCard.querySelector('#pos-search-input');
  const searchBtn = searchCard.querySelector('#pos-search-btn');

  const performSearch = async () => {
    const q = searchInput.value.trim();
    if (!q) return;
    const clients = await window.api.listClients({ query: q });
    resultsArea.innerHTML = '';
    
    if (!clients.length) {
      resultsArea.innerHTML = `<div class="card"><div class="card-body">No client found.</div></div>`;
      return;
    }

    // Take the first matching client for quick POS flow
    const client = clients[0];
    const orders = await window.api.listOrders({ status: 'ready' });
    const clientOrders = orders.filter(o => o.client_id === client.id);
    
    // Also get pending orders to show if they want to deliver all
    const pendingOrders = await window.api.listOrders({ status: 'pending' });
    const clientPending = pendingOrders.filter(o => o.client_id === client.id);

    // Calculate balance
    // We need to fetch all orders for this client to calculate total balance correctly
    const allOrders = await window.api.listOrders({});
    const thisClientAll = allOrders.filter(o => o.client_id === client.id);
    const totalBalance = thisClientAll.reduce((sum, o) => sum + (o.remaining || 0), 0);

    const clientHeader = document.createElement('div');
    clientHeader.className = 'card';
    clientHeader.innerHTML = `
      <div class="card-header">
        <div class="card-title">${client.name} (${client.client_code})</div>
        <div class="card-subtitle">${client.phone || '-'} | ${client.address || '-'}</div>
      </div>
      <div class="card-body">
        <div class="grid grid-4">
          <div class="stat-card">
            <div class="stat-label">${window.i18n.t('total_balance')}</div>
            <div class="stat-value" style="color: ${totalBalance > 0 ? 'var(--danger)' : 'var(--success)'}">Rs ${totalBalance}</div>
          </div>
          <div class="stat-card">
             <div class="stat-label">Ready Orders</div>
             <div class="stat-value">${clientOrders.length}</div>
          </div>
        </div>
      </div>
    `;
    resultsArea.appendChild(clientHeader);

    // Add "Print Bag Label" button
    const actionsRow = document.createElement('div');
    actionsRow.className = 'mt-2';
    const printBtn = document.createElement('button');
    printBtn.className = 'btn btn-outline';
    printBtn.textContent = window.i18n.t('print_label');
    printBtn.onclick = () => {
      // Mock an order object for the label
      const mockOrder = {
        num_clothes: clientOrders.reduce((sum, o) => sum + o.num_clothes, 0),
        remaining: totalBalance
      };
      openThermalLabelWindow(state.shop, client, mockOrder);
    };
    actionsRow.appendChild(printBtn);
    resultsArea.appendChild(actionsRow);

    const ordersCard = document.createElement('div');
    ordersCard.className = 'card mt-3';
    ordersCard.innerHTML = `
      <div class="card-header"><div class="card-title">Orders to Deliver</div></div>
      <div class="card-body">
        <table class="table">
          <thead>
            <tr>
              <th>Cloth</th>
              <th>Qty</th>
              <th>Status</th>
              <th>Delivered</th>
              <th>Balance</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody id="pos-orders-body"></tbody>
        </table>
      </div>
    `;
    resultsArea.appendChild(ordersCard);

    const tbody = ordersCard.querySelector('#pos-orders-body');
    const combined = [...clientOrders, ...clientPending];
    
    if (combined.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;">No active orders found.</td></tr>`;
    }

    combined.forEach(o => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${o.cloth_type}</td>
        <td>${o.num_clothes}</td>
        <td><span class="pill ${o.status === 'pending' ? 'pill-yellow' : 'pill-blue'}">${window.i18n.t(o.status)}</span></td>
        <td>${o.delivered_clothes || 0} / ${o.num_clothes}</td>
        <td>${o.remaining}</td>
        <td>
          <button class="btn btn-sm btn-primary btn-deliver-fast">${window.i18n.t('deliver')}</button>
        </td>
      `;
      
      const deliverBtn = tr.querySelector('.btn-deliver-fast');
      deliverBtn.onclick = async () => {
        const countStr = prompt(`How many clothes to deliver? (Total: ${o.num_clothes}, Already: ${o.delivered_clothes || 0})`, o.num_clothes - (o.delivered_clothes || 0));
        if (countStr === null) return;
        const count = parseInt(countStr);
        if (isNaN(count) || count <= 0) return;
        
        const newTotal = (o.delivered_clothes || 0) + count;
        if (newTotal > o.num_clothes) {
          alert("Cannot deliver more than ordered!");
          return;
        }

        await window.api.updateOrderDelivery({ order_id: o.id, delivered_count: newTotal });
        performSearch(); // Refresh
      };

      tbody.appendChild(tr);
    });
  };

  searchBtn.onclick = performSearch;
  searchInput.onkeypress = (e) => {
    if (e.key === 'Enter') performSearch();
  };

  return container;
}

document.addEventListener('DOMContentLoaded', bootstrap);


(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const rows = $('#userRows');
  const backdrop = $('#createBackdrop');
  const form = $('#createForm');
  const firstField = $('#fullName');
  const toast = $('#toast');
  const primaryFactory = $('#primaryFactory');
  const primaryLine = $('#primaryLine');
  const lineAccessButton = $('#lineAccessButton');
  let toastTimer;
  let restoreFocusTo = null;
  const selected = { factories: new Set(), lines: new Set(), boards: new Set() };
  const factoryOptions = ['Aslak Factory', 'Mifad Factory', 'Cairo Packaging'];
  const boardOptions = ['Aslak Expert', 'MES Overview', 'Alarm & Alert'];
  const factoryLines = {
    'Aslak Factory': ['Line01', 'Line02', 'Line03', 'Line04', 'Line05'],
    'Mifad Factory': ['Mixing Room 1', 'Mixing Room 2', 'Filling Line'],
    'Cairo Packaging': ['Line A', 'Line B', 'Line C']
  };

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 2800);
  }

  function closeMenus(except) {
    $$('.multi-menu').forEach(menu => {
      if (menu !== except) menu.hidden = true;
    });
    $$('.select-trigger').forEach(button => {
      if (button.dataset.menu !== except?.id) button.setAttribute('aria-expanded', 'false');
    });
  }

  function updateMultiLabel(button, values, emptyLabel) {
    const label = values.size ? [...values].join(', ') : emptyLabel;
    button.childNodes[0].nodeValue = label;
    button.classList.toggle('has-selection', values.size > 0);
  }

  function renderOptions(menu, options, group, emptyLabel, button) {
    menu.replaceChildren();
    options.forEach(value => {
      const label = document.createElement('label');
      label.className = 'multi-option';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = value;
      checkbox.checked = selected[group].has(value);
      const text = document.createElement('span');
      text.textContent = value;
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selected[group].add(value);
        else selected[group].delete(value);
        updateMultiLabel(button, selected[group], emptyLabel);
      });
      label.append(checkbox, text);
      menu.append(label);
    });
    updateMultiLabel(button, selected[group], emptyLabel);
  }

  const factoryMenu = $('#factoryMenu');
  const factoryButton = $('[data-menu="factoryMenu"]');
  const lineMenu = $('#lineMenu');
  const boardsMenu = $('#boardsMenu');
  const lineButton = $('[data-menu="lineMenu"]');
  const boardsButton = $('[data-menu="boardsMenu"]');
  renderOptions(factoryMenu, factoryOptions, 'factories', 'Select factories', factoryButton);
  renderOptions(boardsMenu, boardOptions, 'boards', 'Select expert boards', boardsButton);

  function syncFactoryFields() {
    const factory = primaryFactory.value;
    const lines = factoryLines[factory] || [];
    primaryLine.innerHTML = '<option value="">No primary line</option>';
    lines.forEach(line => {
      const option = document.createElement('option');
      option.value = line;
      option.textContent = line;
      primaryLine.append(option);
    });
    primaryLine.disabled = !factory;
    lineAccessButton.disabled = !factory;
    lineAccessButton.classList.toggle('is-disabled', !factory);
    [...selected.lines].forEach(line => {
      if (!lines.includes(line)) selected.lines.delete(line);
    });
    renderOptions(lineMenu, lines, 'lines', 'Select lines', lineButton);
    lineMenu.hidden = true;
    lineButton.setAttribute('aria-expanded', 'false');
  }
  primaryFactory.addEventListener('change', syncFactoryFields);

  $$('.select-trigger').forEach(button => {
    button.addEventListener('click', () => {
      const menu = document.getElementById(button.dataset.menu);
      const willOpen = menu.hidden;
      closeMenus(menu);
      menu.hidden = !willOpen;
      button.setAttribute('aria-expanded', String(willOpen));
    });
  });

  function openCreate() {
    restoreFocusTo = document.activeElement;
    closeMenus();
    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => firstField.focus());
  }
  function closeCreate() {
    backdrop.hidden = true;
    document.body.style.overflow = '';
    form.reset();
    selected.factories.clear();
    selected.lines.clear();
    selected.boards.clear();
    renderOptions(factoryMenu, factoryOptions, 'factories', 'Select factories', factoryButton);
    renderOptions(boardsMenu, boardOptions, 'boards', 'Select expert boards', boardsButton);
    primaryFactory.value = '';
    syncFactoryFields();
    closeMenus();
    restoreFocusTo?.focus?.();
  }
  $('#openCreate').addEventListener('click', openCreate);
  $('#closeCreate').addEventListener('click', closeCreate);
  $('#cancelCreate').addEventListener('click', closeCreate);
  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) closeCreate();
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.multi-field')) closeMenus();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (!backdrop.hidden) closeCreate();
      else if (!roleBackdrop.hidden) closeRoleModal();
      else if (!$('#detailBackdrop').hidden) closeDetails();
      else closeMenus();
    }
  });

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }
  function shortRole(role) {
    return role === 'Administrator' ? 'Admin' : role;
  }
  function scopeSummary() {
    const factories = [...selected.factories];
    const primary = primaryFactory.value;
    const factoryLabel = primary || factories[0] || 'No factory';
    const lineNames = [...selected.lines];
    const lineLabel = lineNames.length ? lineNames.join(', ') : (primary ? 'All lines' : 'No lines');
    return { factoryLabel, lineLabel };
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const name = $('#fullName').value.trim();
    const email = $('#email').value.trim();
    const role = $('#role').value;
    if ($$('#userRows tr').some(row => row.dataset.email?.toLowerCase() === email.toLowerCase())) {
      $('#email').setCustomValidity('A user with this email already exists.');
      $('#email').reportValidity();
      $('#email').setCustomValidity('');
      return;
    }
    const status = $('#activeAccount').checked ? 'Active' : 'Inactive';
    const { factoryLabel, lineLabel } = scopeSummary();
    const initial = name.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();
    const roleLabel = shortRole(role);
    const tr = document.createElement('tr');
    tr.dataset.role = roleLabel;
    tr.dataset.status = status;
    tr.dataset.factory = factoryLabel;
    tr.dataset.email = email;
    tr.dataset.phone = $('#phone').value.trim();
    tr.innerHTML = `
      <td><div class="user-cell"><span class="avatar avatar-soft">${escapeHtml(initial)}</span><span class="user-copy"><strong>${escapeHtml(name)}</strong><small>${escapeHtml(email)}</small></span></div></td>
      <td><span class="role-chip">${escapeHtml(roleLabel)}</span></td>
      <td><div class="scope-copy"><strong>${escapeHtml(factoryLabel)}</strong><small>${escapeHtml(lineLabel)}</small></div></td>
      <td><span class="status-chip ${status === 'Active' ? 'status-active' : 'status-inactive'}">${status}</span></td>
      <td class="login-cell">Never</td>
      <td><div class="row-actions">
        <button class="icon-button row-action" data-action="view" aria-label="View ${escapeHtml(name)}"><svg viewBox="0 0 24 24"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/></svg></button>
        <button class="icon-button row-action" data-action="password" aria-label="Reset ${escapeHtml(name)} password"><svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="m11 12 8-8 3 3-2 2-1.5-1.5L17 9l1.5 1.5-2 2L15 11l-1.6 1.6"/></svg></button>
        <button class="icon-button row-action delete-action" data-action="delete" aria-label="Delete ${escapeHtml(name)}"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"/></svg></button>
      </div></td>`;
    rows.prepend(tr);
    updateRoleUserCounts();
    closeCreate();
    showToast(`${name} was added to user management.`);
    applyFilters();
  });

  function applyFilters() {
    const query = $('#searchInput').value.trim().toLowerCase();
    const role = $('#roleFilter').value;
    const status = $('#statusFilter').value;
    const factory = $('#factoryFilter').value;
    let visible = 0;
    $$('#userRows tr').forEach(row => {
      const text = `${row.dataset.email} ${row.querySelector('.user-copy strong')?.textContent || ''}`.toLowerCase();
      const matchesRole = !role || row.dataset.role === shortRole(role);
      const matches = (!query || text.includes(query)) && matchesRole && (!status || row.dataset.status === status) && (!factory || row.dataset.factory === factory);
      row.hidden = !matches;
      if (matches) visible++;
    });
    $('#emptyState').hidden = visible > 0;
  }
  $('#filterForm').addEventListener('submit', event => { event.preventDefault(); applyFilters(); });
  ['searchInput', 'roleFilter', 'statusFilter', 'factoryFilter'].forEach(id => $(`#${id}`).addEventListener('input', applyFilters));

  const detailBackdrop = $('#detailBackdrop');
  function closeDetails() {
    detailBackdrop.hidden = true;
    document.body.style.overflow = '';
    restoreFocusTo?.focus?.();
  }
  function openDetails(row) {
    const cells = $$('td', row);
    const name = $('.user-copy strong', row)?.textContent || 'User';
    const email = $('.user-copy small', row)?.textContent || '';
    const factory = $('.scope-copy strong', row)?.textContent || '—';
    const scope = $('.scope-copy small', row)?.textContent || '—';
    const data = [
      ['Email', email], ['Role', row.dataset.role || '—'], ['Status', row.dataset.status || '—'], ['Factory', factory], ['Line access', scope], ['Last login', cells[4]?.textContent || '—'], ['Phone', row.dataset.phone || 'Not provided']
    ];
    $('#detailTitle').textContent = name;
    $('#detailBackdrop .eyebrow').textContent = 'Account details';
    $('#detailContent').replaceChildren(...data.map(([label, value]) => {
      const item = document.createElement('div'); item.className = 'detail-item';
      const title = document.createElement('span'); title.textContent = label;
      const content = document.createElement('strong'); content.textContent = value;
      item.append(title, content); return item;
    }));
    restoreFocusTo = document.activeElement;
    detailBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  $('#closeDetails').addEventListener('click', closeDetails);
  $('#detailDone').addEventListener('click', closeDetails);
  detailBackdrop.addEventListener('click', event => { if (event.target === detailBackdrop) closeDetails(); });
  rows.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const row = button.closest('tr');
    const name = $('.user-copy strong', row)?.textContent || 'User';
    if (button.dataset.action === 'view') openDetails(row);
    if (button.dataset.action === 'password') showToast(`Password reset for ${name} can be connected to your account service.`);
    if (button.dataset.action === 'delete' && window.confirm(`Delete ${name}?`)) {
      row.remove(); updateRoleUserCounts(); applyFilters(); showToast(`${name} was removed.`);
    }
  });

  $('#myPassword').addEventListener('click', () => showToast('Connect this action to your password settings flow.'));

  // Role tab and role management
  const roleBackdrop = $('#roleBackdrop');
  const roleForm = $('#roleForm');
  const roleRows = $('#roleRows');
  const scopeChecks = $$('.scope-check');
  const permissionChecks = $$('.permission-check');
  const permissionPages = $$('.permission-page');
  let editingRoleRow = null;

  function switchTab(tab) {
    const rolesSelected = tab === 'roles';
    $('#rolesTab').classList.toggle('active', rolesSelected);
    $('#usersTab').classList.toggle('active', !rolesSelected);
    $('#rolesTab').setAttribute('aria-selected', String(rolesSelected));
    $('#usersTab').setAttribute('aria-selected', String(!rolesSelected));
    $('#rolesPanel').hidden = !rolesSelected;
    $('#usersPanel').hidden = rolesSelected;
    $('#pageTitle').textContent = rolesSelected ? 'Role Management' : 'User Management';
    document.title = `${rolesSelected ? 'Role' : 'User'} Management · GenieSys`;
  }
  $('#rolesTab').addEventListener('click', () => switchTab('roles'));
  $('#usersTab').addEventListener('click', () => switchTab('users'));

  function syncScopeControls() {
    $$('.scope-factory-check').forEach(parent => {
      const children = $$(`.scope-check[data-parent-factory="${CSS.escape(parent.value)}"]`);
      const checkedCount = children.filter(input => input.checked).length;
      parent.indeterminate = checkedCount > 0 && checkedCount < children.length;
      if (checkedCount === children.length && checkedCount > 0) parent.checked = true;
      if (!checkedCount) parent.checked = false;
    });
    const selectedCount = scopeChecks.filter(input => input.checked || input.indeterminate).length;
    $('#roleScopeAll').checked = selectedCount === scopeChecks.length && scopeChecks.length > 0;
    $('#roleScopeAll').indeterminate = selectedCount > 0 && selectedCount < scopeChecks.length;
  }
  $('#roleScopeAll').addEventListener('change', event => {
    scopeChecks.forEach(input => { input.checked = event.target.checked; input.indeterminate = false; });
    syncScopeControls();
  });
  $('#roleScopeGrid').addEventListener('change', event => {
    const input = event.target.closest('.scope-check');
    if (!input) return;
    if (input.classList.contains('scope-factory-check')) {
      $$('.scope-check[data-parent-factory="' + CSS.escape(input.value) + '"]').forEach(child => { child.checked = input.checked; });
    }
    syncScopeControls();
  });
  function syncPermissionControls() {
    permissionPages.forEach(page => {
      const items = $$('.permission-check', page);
      const checkedCount = items.filter(input => input.checked).length;
      const selectAll = $('.page-select-all-input', page);
      const countLabel = $('.permission-count', page);
      selectAll.checked = items.length > 0 && checkedCount === items.length;
      selectAll.indeterminate = checkedCount > 0 && checkedCount < items.length;
      countLabel.textContent = `${checkedCount}/${items.length} selected`;
      countLabel.classList.toggle('has-selection', checkedCount > 0);
    });
    const checkedCount = permissionChecks.filter(input => input.checked).length;
    $('#permissionSelectAll').checked = permissionChecks.length > 0 && checkedCount === permissionChecks.length;
    $('#permissionSelectAll').indeterminate = checkedCount > 0 && checkedCount < permissionChecks.length;
  }
  $('#permissionSelectAll').addEventListener('change', event => {
    permissionChecks.forEach(input => { input.checked = event.target.checked; });
    syncPermissionControls();
  });
  permissionPages.forEach(page => {
    const selectAll = $('.page-select-all-input', page);
    selectAll.addEventListener('change', event => {
      $$('.permission-check', page).forEach(input => { input.checked = event.target.checked; });
      syncPermissionControls();
    });
    $$('.permission-check', page).forEach(input => input.addEventListener('change', syncPermissionControls));
  });

  function clearRoleForm() {
    roleForm.reset();
    permissionPages.forEach((page, index) => { page.open = index === 0; });
    scopeChecks.forEach(input => { input.checked = false; input.indeterminate = false; });
    permissionChecks.forEach(input => { input.checked = false; });
    $('#roleScopeAll').checked = false;
    $('#roleScopeAll').indeterminate = false;
    syncScopeControls();
    syncPermissionControls();
  }
  function openRoleModal(row = null) {
    editingRoleRow = row;
    clearRoleForm();
    const editing = Boolean(row);
    $('#roleModalTitle').textContent = editing ? 'Edit role' : 'Add role';
    $('#roleModalDescription').textContent = editing ? 'Update this role’s scope and permissions.' : 'Choose where this role applies and what it can do.';
    $('#roleSubmitButton').textContent = editing ? 'Save changes' : 'Add role';
    if (row) {
      $('#roleName').value = row.dataset.roleName;
      $('#roleDescriptionInput').value = row.dataset.description || '';
      $('#roleActive').checked = row.dataset.status === 'Active';
      const scopes = JSON.parse(row.dataset.scopes || '{"factories":[],"lines":[]}');
      scopeChecks.forEach(input => {
        if (input.dataset.scopeKind === 'factory') input.checked = scopes.factories.includes(input.value);
        if (input.dataset.scopeKind === 'line') input.checked = scopes.lines.includes(input.value);
      });
      const permissions = JSON.parse(row.dataset.permissionDetails || '[]');
      permissionChecks.forEach(input => {
        input.checked = permissions.some(item => item.module === input.dataset.module && item.items.includes(input.dataset.item));
      });
      syncPermissionControls();
      syncScopeControls();
    }
    restoreFocusTo = document.activeElement;
    roleBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => $('#roleName').focus());
  }
  function closeRoleModal() {
    roleBackdrop.hidden = true;
    document.body.style.overflow = '';
    clearRoleForm();
    editingRoleRow = null;
    restoreFocusTo?.focus?.();
  }
  $('#openRoleModal').addEventListener('click', () => openRoleModal());
  $('#closeRoleModal').addEventListener('click', closeRoleModal);
  $('#cancelRole').addEventListener('click', closeRoleModal);
  roleBackdrop.addEventListener('click', event => { if (event.target === roleBackdrop) closeRoleModal(); });

  function getSelectedRoleScopes() {
    const factories = [...new Set([
      ...$$('.scope-factory-check:checked').map(input => input.value),
      ...$$(".scope-check[data-scope-kind='line']:checked").map(input => input.dataset.parentFactory)
    ])];
    return {
      factories,
      lines: $$(".scope-check[data-scope-kind='line']:checked").map(input => input.value)
    };
  }
  function describeScopes(scopes) {
    const allFactories = scopes.factories.length === 2 && scopes.lines.length === 7;
    const main = allFactories ? 'All factories' : (scopes.factories.join(', ') || 'No factory');
    const detail = [];
    if (scopes.factories.length) detail.push(scopes.lines.length ? `${scopes.lines.length} lines` : 'All lines');
    return { main, detail: detail.join(' · ') || 'No lines selected' };
  }
  function selectedRolePermissions() {
    const byModule = new Map();
    permissionChecks.filter(input => input.checked).forEach(input => {
      if (!byModule.has(input.dataset.module)) byModule.set(input.dataset.module, []);
      byModule.get(input.dataset.module).push(input.dataset.item);
    });
    return [...byModule].map(([module, items]) => ({ module, items }));
  }
  function permissionLabel(permissionDetails) {
    const itemCount = permissionDetails.reduce((total, page) => total + page.items.length, 0);
    if (itemCount === permissionChecks.length) return 'All screen elements';
    if (!itemCount) return 'No view access';
    return `${permissionDetails.length} screens · ${itemCount} items`;
  }
  function updateRoleUserCounts() {
    $$('#roleRows tr').forEach(row => {
      const roleName = row.dataset.roleName.toLowerCase();
      const count = $$('#userRows tr').filter(user => (user.dataset.role || '').toLowerCase() === roleName).length;
      row.dataset.users = count;
      const countLabel = $('.user-count', row);
      if (countLabel) countLabel.textContent = `${count} ${count === 1 ? 'user' : 'users'}`;
    });
  }
  function addRoleOption(name) {
    ['#role', '#roleFilter'].forEach(selector => {
      const select = $(selector);
      const exists = [...select.options].some(option => option.value.toLowerCase() === name.toLowerCase());
      if (!exists) select.add(new Option(name, name));
    });
  }
  function buildRoleRow(name, description, scopes, permissionDetails, status, oldRow = null) {
    const { main, detail } = describeScopes(scopes);
    const permissions = permissionLabel(permissionDetails);
    const row = oldRow || document.createElement('tr');
    row.dataset.roleName = name;
    row.dataset.status = status;
    row.dataset.scope = main;
    row.dataset.scopes = JSON.stringify(scopes);
    row.dataset.factories = JSON.stringify(scopes.factories);
    row.dataset.users = oldRow?.dataset.users || '0';
    row.dataset.system = 'false';
    row.dataset.description = description;
    row.dataset.permissions = permissions;
    row.dataset.permissionDetails = JSON.stringify(permissionDetails);
    row.innerHTML = `
      <td><div class="role-name-cell"><span class="role-icon"><svg viewBox="0 0 24 24"><path d="M12 3 5 6v5c0 4.5 2.7 7.8 7 10 4.3-2.2 7-5.5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg></span><span class="role-name-copy"><strong>${escapeHtml(name)}</strong><small>${escapeHtml(description || 'Custom role')}</small></span></div></td>
      <td><span class="user-count">${row.dataset.users} ${Number(row.dataset.users) === 1 ? 'user' : 'users'}</span></td>
      <td><div class="scope-copy"><strong>${escapeHtml(main)}</strong><small>${escapeHtml(detail)}</small></div></td>
      <td><span class="permission-summary">${escapeHtml(permissions)}</span></td>
      <td><span class="status-chip ${status === 'Active' ? 'status-active' : 'status-inactive'}">${status}</span></td>
      <td><div class="row-actions">
        <button class="icon-button role-action" data-role-action="view" aria-label="View ${escapeHtml(name)} role"><svg viewBox="0 0 24 24"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/></svg></button>
        <button class="icon-button role-action" data-role-action="edit" aria-label="Edit ${escapeHtml(name)} role"><svg viewBox="0 0 24 24"><path d="m14 5 5 5M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"/></svg></button>
        <button class="icon-button role-action delete-action" data-role-action="delete" aria-label="Delete ${escapeHtml(name)} role"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"/></svg></button>
      </div></td>`;
    return row;
  }
  function applyRoleFilters() {
    const query = $('#roleSearch').value.trim().toLowerCase();
    const status = $('#roleStatusFilter').value;
    const scope = $('#roleScopeFilter').value;
    let visible = 0;
    $$('#roleRows tr').forEach(row => {
      let factories = [];
      try { factories = JSON.parse(row.dataset.factories || '[]'); } catch (_) { factories = []; }
      if (!factories.length && row.dataset.scope) {
        factories = row.dataset.scope === 'All factories' ? ['Aslak Factory', 'Cairo Packaging'] : [row.dataset.scope];
      }
      const searchable = `${row.dataset.roleName} ${row.dataset.description || ''} ${row.dataset.permissions || ''}`.toLowerCase();
      const matchesScope = !scope || (scope === 'All factories' ? row.dataset.scope === 'All factories' : factories.includes(scope));
      const matches = (!query || searchable.includes(query)) && (!status || row.dataset.status === status) && matchesScope;
      row.hidden = !matches;
      if (matches) visible++;
    });
    $('#rolesEmptyState').hidden = visible > 0;
  }
  $('#roleFilterForm').addEventListener('submit', event => { event.preventDefault(); applyRoleFilters(); });
  ['roleSearch', 'roleStatusFilter', 'roleScopeFilter'].forEach(id => $(`#${id}`).addEventListener('input', applyRoleFilters));

  roleForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!roleForm.reportValidity()) return;
    const name = $('#roleName').value.trim();
    const duplicate = $$('#roleRows tr').some(row => row !== editingRoleRow && row.dataset.roleName.toLowerCase() === name.toLowerCase());
    if (duplicate) {
      $('#roleName').setCustomValidity('A role with this name already exists.');
      $('#roleName').reportValidity();
      $('#roleName').setCustomValidity('');
      return;
    }
    const scopes = getSelectedRoleScopes();
    if (!scopes.factories.length) {
      showToast('Choose at least one factory or line.');
      $('#roleScopeGrid').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const permissions = selectedRolePermissions();
    if (!permissions.length) {
      showToast('Choose at least one permission for this role.');
      $('.permissions-section').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const description = $('#roleDescriptionInput').value.trim();
    const status = $('#roleActive').checked ? 'Active' : 'Inactive';
    const row = buildRoleRow(name, description, scopes, permissions, status, editingRoleRow);
    if (!editingRoleRow) roleRows.prepend(row);
    addRoleOption(name);
    applyRoleFilters();
    closeRoleModal();
    showToast(`${name} role ${editingRoleRow ? 'updated' : 'added'}.`);
  });

  function showRoleDetails(row) {
    const factories = (() => { try { return JSON.parse(row.dataset.factories || '[]'); } catch (_) { return []; } })();
    const scopes = (() => { try { return JSON.parse(row.dataset.scopes || '{}'); } catch (_) { return {}; } })();
    const values = [
      ['Role type', row.dataset.system === 'true' ? 'System role' : 'Custom role'],
      ['Description', row.dataset.description || '—'],
      ['Assigned users', row.dataset.users || '0'],
      ['Status', row.dataset.status],
      ['Factories', factories.join(', ') || row.dataset.scope || '—'],
      ['Lines', scopes.lines?.join(', ') || 'All lines'],
      ['Permissions', row.dataset.permissions || '—']
    ];
    $('#detailTitle').textContent = row.dataset.roleName;
    $('#detailBackdrop .eyebrow').textContent = 'Role details';
    $('#detailContent').replaceChildren(...values.map(([label, value]) => {
      const item = document.createElement('div'); item.className = 'detail-item';
      const title = document.createElement('span'); title.textContent = label;
      const content = document.createElement('strong'); content.textContent = value;
      item.append(title, content); return item;
    }));
    restoreFocusTo = document.activeElement;
    detailBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  roleRows.addEventListener('click', event => {
    const button = event.target.closest('[data-role-action]');
    if (!button) return;
    const row = button.closest('tr');
    if (button.dataset.roleAction === 'view') showRoleDetails(row);
    if (button.dataset.roleAction === 'edit') {
      if (row.dataset.system === 'true') showToast('System roles are protected from editing.');
      else openRoleModal(row);
    }
    if (button.dataset.roleAction === 'delete') {
      if (row.dataset.system === 'true') { showToast('System roles cannot be deleted.'); return; }
      if (Number(row.dataset.users || 0) > 0) { showToast('Reassign users before deleting this role.'); return; }
      const name = row.dataset.roleName;
      if (window.confirm(`Delete the ${name} role?`)) {
        row.remove();
        ['#role', '#roleFilter'].forEach(selector => {
          [...$(selector).options].forEach(option => { if (option.value === name) option.remove(); });
        });
        applyRoleFilters(); showToast(`${name} role was deleted.`);
      }
    }
  });
  if (roleBackdrop && !$('#rolesTab').classList.contains('active')) switchTab('users');
  $$('#roleRows tr[data-system="true"] [data-role-action="edit"]').forEach(button => { button.disabled = true; button.title = 'System role'; });
  updateRoleUserCounts();
  syncScopeControls();
  syncPermissionControls();

  function tickClock() {
    const now = new Date();
    $('#clock').textContent = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
  tickClock();
  setInterval(tickClock, 1000);
  syncFactoryFields();
})();

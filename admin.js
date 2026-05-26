/**
 * VaultX — Panneau d'administration
 * Gère les utilisateurs et les entrées depuis la vue admin.
 */

/* ── Ouvrir le panneau admin ─────────────────────────────── */
async function openAdmin() {
  document.getElementById('vault-screen').classList.remove('active');
  document.getElementById('admin-screen').classList.add('active');
  await loadAdminData();
}

/* ── Fermer le panneau admin ─────────────────────────────── */
function closeAdmin() {
  document.getElementById('admin-screen').classList.remove('active');
  document.getElementById('vault-screen').classList.add('active');
}

/* ── Basculer entre les onglets Utilisateurs / Entrées ───── */
function switchAdminTab(tab, el) {
  document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
  el.classList.add('active');
  document.getElementById(`admin-${tab}`).classList.add('active');
}

/* ── Charger les données admin ───────────────────────────── */
async function loadAdminData() {
  try {
    const [users, allEntries] = await Promise.all([
      apiFetch('/admin/users'),
      apiFetch('/admin/entries'),
    ]);

    // Statistiques
    document.getElementById('stat-users').textContent   = users.length;
    document.getElementById('stat-entries').textContent = allEntries.length;
    document.getElementById('stat-admins').textContent  = users.filter(u => u.role === 'admin').length;

    // Tableau utilisateurs
    document.getElementById('admin-users-tbody').innerHTML = users.map(u => `
      <tr>
        <td>${escHtml(u.first_name + ' ' + u.last_name)}</td>
        <td style="font-family:var(--mono);font-size:.78rem">${escHtml(u.email)}</td>
        <td><span class="badge ${u.role}">${u.role}</span></td>
        <td style="text-align:center">${u.entry_count}</td>
        <td style="font-family:var(--mono);font-size:.75rem">${fmtDate(u.created_at)}</td>
        <td style="font-family:var(--mono);font-size:.75rem">${u.last_login ? fmtDate(u.last_login) : '—'}</td>
        <td>
          ${u.role !== 'admin'
            ? `<button class="btn-danger-sm" onclick="adminDeleteUser(${u.id})">Supprimer</button>`
            : '—'}
        </td>
      </tr>`).join('');

    // Tableau entrées chiffrées
    document.getElementById('admin-entries-tbody').innerHTML = allEntries.map(e => `
      <tr>
        <td>${escHtml(e.app_name)}</td>
        <td style="font-family:var(--mono);font-size:.78rem">${escHtml(e.username)}</td>
        <td style="font-family:var(--mono);font-size:.75rem;color:var(--text3)">${escHtml(e.user_email)}</td>
        <td style="font-family:var(--mono);font-size:.7rem;color:var(--text3);
                   max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
          ${escHtml(e.encrypted_pw)}
        </td>
        <td style="font-family:var(--mono);font-size:.75rem">${fmtDate(e.created_at)}</td>
      </tr>`).join('');

  } catch (e) {
    toast('❌ Erreur chargement admin : ' + e.message);
  }
}

/* ── Supprimer un utilisateur ────────────────────────────── */
async function adminDeleteUser(id) {
  if (!confirm('Supprimer cet utilisateur et toutes ses entrées ?')) return;
  try {
    await apiFetch(`/admin/users/${id}`, { method: 'DELETE' });
    toast('Utilisateur supprimé');
    await loadAdminData();
  } catch (e) {
    toast('❌ ' + e.message);
  }
}

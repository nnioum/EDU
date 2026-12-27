(() => {
  const TESTER = 0;
  const MANAGER = 2;

  const selected = new Set();
  let tickets = [];
  let userId = null;
  let selectMode = false;

  const byId = (id) => document.getElementById(id);

  function canDelete(ticket) {
    const roles = ticket.myRoles || [];
    return roles.includes(MANAGER) || (roles.includes(TESTER) && ticket.authorId === userId);
  }

  function updateControls() {
    byId('deleteModeBtn').textContent = selectMode ? '✕ Отмена' : '− Удалить тикет';
    byId('selectColumn').hidden = !selectMode;
    byId('deleteSelectedBtn').hidden = !selectMode;
    byId('deleteSelectedBtn').disabled = selected.size === 0;
    byId('ticketsCount').hidden = selected.size > 0;
    byId('selectedCount').textContent = selected.size > 0 ? `Выбрано: ${selected.size}` : '';
  }

  function drawCheckboxes() {
    document.querySelectorAll('#ticketsTableBody tr').forEach((row, index) => {
      row.querySelector('.select-cell')?.remove();
      row.classList.remove('row-selected', 'row-locked');

      const ticket = tickets[index];
      if (!selectMode || !ticket) return;

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.disabled = !canDelete(ticket);
      checkbox.checked = selected.has(ticket.id);
      row.classList.toggle('row-locked', checkbox.disabled);
      row.classList.toggle('row-selected', checkbox.checked);

      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selected.add(ticket.id);
        else selected.delete(ticket.id);
        row.classList.toggle('row-selected', checkbox.checked);
        updateControls();
      });

      const cell = document.createElement('td');
      cell.className = 'select-cell';
      cell.append(checkbox);
      row.prepend(cell);
    });

    const message = document.querySelector('#ticketsTableBody td[colspan]');
    if (message) message.colSpan = selectMode ? 7 : 6;

    updateControls();
  }

  window.onTicketsRendered = (items) => {
    tickets = items;
    const visible = new Set(items.map((ticket) => ticket.id));
    selected.forEach((id) => {
      if (!visible.has(id)) selected.delete(id);
    });
    drawCheckboxes();
  };

  function openConfirm() {
    byId('deleteTitle').textContent = `Удалить выбранные тикеты: ${selected.size}?`;
    byId('deleteText').textContent =
      'Комментарии, вложения и история тоже удалятся. Вернуть их будет нельзя.';
    byId('confirmDeleteBtn').hidden = false;
    byId('confirmDeleteBtn').disabled = false;
    byId('deleteModal').hidden = false;
  }

  async function deleteSelected() {
    byId('confirmDeleteBtn').disabled = true;

    const results = await Promise.allSettled(
      [...selected].map((id) =>
        EduApi.request(`/api/bugs/${encodeURIComponent(id)}`, { method: 'DELETE' })
      )
    );
    const failed = results.filter((result) => result.status === 'rejected');

    selected.clear();
    selectMode = failed.length > 0;
    await window.reloadTickets();

    if (failed.length === 0) {
      byId('deleteModal').hidden = true;
      return;
    }

    byId('deleteTitle').textContent = `Не удалось удалить: ${failed.length}`;
    byId('deleteText').textContent = failed[0].reason.message;
    byId('confirmDeleteBtn').hidden = true;
  }

  document.addEventListener('DOMContentLoaded', async () => {
    byId('deleteModeBtn').addEventListener('click', () => {
      selectMode = !selectMode;
      selected.clear();
      drawCheckboxes();
    });
    byId('deleteSelectedBtn').addEventListener('click', openConfirm);
    byId('confirmDeleteBtn').addEventListener('click', deleteSelected);
    byId('cancelDeleteBtn').addEventListener('click', () => {
      byId('deleteModal').hidden = true;
    });

    userId = (await EduApi.me()).id;
    drawCheckboxes();
  });
})();
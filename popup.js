const defaultPhrases = [
  {
    id: "1",
    name: "Приветствие",
    category: "Работа",
    text: "Здравствуйте!\n\nСпасибо за ваше обращение.",
  },
  {
    id: "2",
    name: "Реквизиты",
    category: "Работа",
    text: "ООО «Компания»\nИНН: 1234567890",
  },
  {
    id: "3",
    name: "Как дела?",
    category: "Личное",
    text: "Привет! Как твои дела? Что нового?",
  },
];

let currentPhrases = [];
let editId = null;
let categoryStates = {};

document.addEventListener("DOMContentLoaded", () => {
  chrome.storage.local.get(
    ["phrases", "categoryStates", "categoryOrder"],
    (result) => {
      if (result.phrases) {
        currentPhrases = result.phrases;
      } else {
        currentPhrases = defaultPhrases;
        chrome.storage.local.set({ phrases: currentPhrases });
      }

      if (result.categoryStates) {
        categoryStates = result.categoryStates;
      } else {
        defaultPhrases.forEach((p) => {
          categoryStates[p.category] = true;
        });
        chrome.storage.local.set({ categoryStates });
      }

      if (result.categoryOrder) {
        categoryOrder = result.categoryOrder;
      }

      renderPhrases();
      updateCategoriesDatalist();
    },
  );

  document.getElementById("saveBtn").addEventListener("click", savePhrase);
  document.getElementById("cancelBtn").addEventListener("click", resetForm);
  document.getElementById("exportBtn").addEventListener("click", exportPhrases);

  document
    .getElementById("importToggleBtn")
    .addEventListener("click", toggleImportBox);
  document
    .getElementById("closeImportBtn")
    .addEventListener("click", toggleImportBox);
  document
    .getElementById("applyImportBtn")
    .addEventListener("click", processTextImport);

  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      const query = e.target.value.trim();
      renderPhrases(query);
    });
  }

  // СЛЕЖКА ЗА КЛИКОМ НА "Управление фразами"
  const adminSummary = document.querySelector(".admin-summary");
  const adminPanel = document.getElementById("adminPanel");

  if (adminSummary && adminPanel) {
    adminSummary.addEventListener("click", (e) => {
      e.preventDefault(); // Отключаем стандартное резкое открытие браузера

      const isOpening = !adminPanel.open;
      adminPanel.open = isOpening; // Переключаем состояние панели вручную

      if (isOpening) {
        // Прокручиваем окно до самого низа
        adminPanel.scrollIntoView({ behavior: "smooth", block: "end" });

        // Переносим фокус в поле "Название"
        const nameInput = document.getElementById("phraseName");
        if (nameInput) {
          nameInput.focus();
        }
      }
    });
  }
});

function toggleImportBox() {
  const box = document.getElementById("importTextBox");
  box.classList.toggle("hidden");

  // Если окно импорта открылось (класс hidden убран), делаем промотку и фокус
  if (!box.classList.contains("hidden")) {
    // Очищаем поле от старого текста
    document.getElementById("importJsonInput").value = "";

    // ПРОКРУТКА: Плавно проматываем окно расширения до самого низа
    box.scrollIntoView({ behavior: "smooth", block: "end" });

    // АВТОФОКУС: Переносим курсор в текстовое поле для вставки JSON
    const jsonInput = document.getElementById("importJsonInput");
    if (jsonInput) {
      jsonInput.focus();
    }
  } else {
    document.getElementById("importJsonInput").value = "";
  }
}

function updateCategoriesDatalist() {
  const datalist = document.getElementById("categoriesDataset");
  if (!datalist) return;
  datalist.innerHTML = "";

  const allCats = [
    ...currentPhrases.map((p) => p.category || "Общие"),
    ...Object.keys(categoryStates),
  ];
  const categories = [...new Set(allCats)].map((c) => c.trim());

  categories.forEach((cat) => {
    const option = document.createElement("option");
    option.value = cat;
    datalist.appendChild(option);
  });
}

function renderPhrases(searchQuery = "") {
  const container = document.getElementById("phrasesList");
  if (!container) return;
  container.innerHTML = "";

  const lowercaseQuery = searchQuery.toLowerCase();
  const grouped = {};

  Object.keys(categoryStates).forEach((cat) => {
    grouped[cat.trim()] = [];
  });

  currentPhrases.forEach((phrase) => {
    if (
      searchQuery &&
      !phrase.name.toLowerCase().includes(lowercaseQuery) &&
      !phrase.text.toLowerCase().includes(lowercaseQuery)
    ) {
      return;
    }
    const cat = (phrase.category || "Общие").trim();
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(phrase);
  });

  const matchedCategories = Object.keys(grouped);
  if (matchedCategories.length === 0) {
    container.innerHTML =
      '<p style="color:#666; font-size:13px; margin:5px 0; text-align:center;">Ничего не найдено</p>';
    return;
  }

  for (const [categoryName, phrases] of Object.entries(grouped)) {
    if (searchQuery && phrases.length === 0) continue;

    const details = document.createElement("details");
    details.className = "category-details";

    if (searchQuery) {
      details.open = true;
    } else if (categoryStates[categoryName] === true) {
      details.open = true;
    }

    details.addEventListener("toggle", () => {
      if (!document.getElementById("searchInput").value.trim()) {
        categoryStates[categoryName] = details.open;
        chrome.storage.local.set({ categoryStates });
      }
    });

    const summary = document.createElement("summary");
    summary.className = "category-summary";

    const titleSpan = document.createElement("span");
    titleSpan.textContent = categoryName;
    summary.appendChild(titleSpan);

    if (phrases.length === 0 && !searchQuery) {
      const btnDeleteCat = document.createElement("button");
      btnDeleteCat.className = "btn-delete-cat";
      btnDeleteCat.textContent = "❌ Удалить категорию";
      btnDeleteCat.title = "Удалить пустую категорию из памяти";
      btnDeleteCat.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (confirm(`Удалить пустую категорию "${categoryName}"?`)) {
          delete categoryStates[categoryName];
          chrome.storage.local.set({ categoryStates }, () => {
            renderPhrases();
            updateCategoriesDatalist();
          });
        }
      });
      summary.appendChild(btnDeleteCat);
    }

    details.appendChild(summary);

    const contentDiv = document.createElement("div");
    contentDiv.className = "category-content";
    contentDiv.dataset.category = categoryName;

    if (!searchQuery) {
      setupCategoryContentDrop(contentDiv);
    }

    if (phrases.length === 0 && !searchQuery) {
      const emptyHint = document.createElement("div");
      emptyHint.className = "empty-hint";
      emptyHint.style =
        "color: #bbb; font-size: 11px; text-align: center; padding: 4px; pointer-events: none; user-select: none;";
      emptyHint.textContent = "(Перетащите фразу сюда)";
      contentDiv.appendChild(emptyHint);
    }

    phrases.forEach((phrase) => {
      const row = document.createElement("div");
      row.className = "phrase-row";
      row.dataset.id = phrase.id;

      if (!searchQuery) {
        row.draggable = true;
        setupDragAndDropEvents(row);
      } else {
        row.draggable = false;
        row.style.cursor = "default";
      }

      const btnInsert = document.createElement("button");
      btnInsert.className = "btn-insert";
      btnInsert.textContent = phrase.name;
      btnInsert.title = phrase.text;
      btnInsert.addEventListener("click", () => insertPhrase(phrase.text));

      const btnEdit = document.createElement("button");
      btnEdit.className = "btn-action";
      btnEdit.textContent = "✏️";
      btnEdit.addEventListener("click", () => startEdit(phrase.id));

      const btnDel = document.createElement("button");
      btnDel.className = "btn-action btn-delete";
      btnDel.textContent = "🗑️";
      btnDel.addEventListener("click", () => deletePhrase(phrase.id));

      row.appendChild(btnInsert);
      row.appendChild(btnEdit);
      row.appendChild(btnDel);

      contentDiv.appendChild(row);
    });

    details.appendChild(contentDiv);
    container.appendChild(details);
  }
}

let draggedElement = null;

function setupDragAndDropEvents(row) {
  row.addEventListener("dragstart", (e) => {
    draggedElement = row;
    row.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
  });

  row.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (row === draggedElement) return;
    row.classList.add("drag-over");
  });

  row.addEventListener("dragleave", () => {
    row.classList.remove("drag-over");
  });

  row.addEventListener("drop", (e) => {
    e.preventDefault();
    e.stopPropagation();
    row.classList.remove("drag-over");

    if (row === draggedElement) return;

    const parent = row.parentNode;
    const hint = parent.querySelector(".empty-hint");
    if (hint) hint.remove();

    const allRows = Array.from(parent.children).filter((el) =>
      el.classList.contains("phrase-row"),
    );
    const draggedIndex = allRows.indexOf(draggedElement);
    const targetIndex = allRows.indexOf(row);

    if (parent === draggedElement.parentNode && draggedIndex < targetIndex) {
      parent.insertBefore(draggedElement, row.nextSibling);
    } else {
      parent.insertBefore(draggedElement, row);
    }

    saveNewOrder();
  });

  row.addEventListener("dragend", () => {
    row.classList.remove("dragging");
    draggedElement = null;
    document
      .querySelectorAll(".phrase-row")
      .forEach((r) => r.classList.remove("drag-over"));
    document
      .querySelectorAll(".category-content")
      .forEach((c) => c.classList.remove("drag-over-zone"));
  });
}

function setupCategoryContentDrop(contentDiv) {
  contentDiv.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (draggedElement && draggedElement.parentNode !== contentDiv) {
      contentDiv.classList.add("drag-over-zone");
    }
  });

  contentDiv.addEventListener("dragleave", () => {
    contentDiv.classList.remove("drag-over-zone");
  });

  contentDiv.addEventListener("drop", (e) => {
    e.preventDefault();
    contentDiv.classList.remove("drag-over-zone");

    if (draggedElement && draggedElement.parentNode !== contentDiv) {
      const hint = contentDiv.querySelector(".empty-hint");
      if (hint) hint.remove();

      contentDiv.appendChild(draggedElement);
      saveNewOrder();
    }
  });
}
function saveNewOrder() {
  const categories = document.querySelectorAll(".category-content");
  let updatedPhrases = [];

  categories.forEach((catDiv) => {
    const categoryName = catDiv.dataset.category;
    const rows = catDiv.querySelectorAll(".phrase-row");

    rows.forEach((row) => {
      const phraseId = row.dataset.id;
      const origPhrase = currentPhrases.find((p) => p.id === phraseId);
      if (origPhrase) {
        origPhrase.category = categoryName;
        updatedPhrases.push(origPhrase);
      }
    });
  });

  currentPhrases.forEach((p) => {
    if (!updatedPhrases.find((up) => up.id === p.id)) {
      updatedPhrases.push(p);
    }
  });

  currentPhrases = updatedPhrases;
  chrome.storage.local.set({ phrases: currentPhrases }, () => {
    updateCategoriesDatalist();
    renderPhrases(document.getElementById("searchInput")?.value || "");
  });
}

function savePhrase() {
  const nameInput = document.getElementById("phraseName");
  const catInput = document.getElementById("phraseCategory");
  const textInput = document.getElementById("phraseText");

  const name = nameInput.value.trim();
  let category = catInput.value.trim() || "Общие";
  const text = textInput.value;

  if (!name || !text.trim()) {
    alert("Заполните название и текст фразы!");
    return;
  }

  if (editId) {
    currentPhrases = currentPhrases.map((p) =>
      p.id === editId ? { ...p, name, category, text } : p,
    );
  } else {
    const newPhrase = { id: Date.now().toString(), name, category, text };
    currentPhrases.push(newPhrase);
    categoryStates[category] = true;
  }

  chrome.storage.local.set({ phrases: currentPhrases, categoryStates }, () => {
    const searchInput = document.getElementById("searchInput");
    if (searchInput) searchInput.value = "";

    renderPhrases();
    updateCategoriesDatalist();
    resetForm();
  });
}

function startEdit(id) {
  const phrase = currentPhrases.find((p) => p.id === id);
  if (!phrase) return;

  editId = id;
  document.getElementById("phraseName").value = phrase.name;
  document.getElementById("phraseCategory").value = phrase.category || "Общие";
  document.getElementById("phraseText").value = phrase.text;

  document.getElementById("formTitle").textContent = "Редактировать фразу";
  document.getElementById("saveBtn").textContent = "Обновить";
  document.getElementById("cancelBtn").classList.remove("hidden");

  const adminPanel = document.getElementById("adminPanel");
  adminPanel.open = true;

  // ПРОКРУТКА: Плавно проматываем окно до панели управления фраз
  adminPanel.scrollIntoView({ behavior: "smooth", block: "end" });

  // АВТОФОКУС: Перемещаем курсор в поле "Название" и выделяем текст
  const nameInput = document.getElementById("phraseName");
  if (nameInput) {
    nameInput.focus();
  }
}

function deletePhrase(id) {
  if (confirm("Удалить эту фразу?")) {
    currentPhrases = currentPhrases.filter((p) => p.id !== id);
    if (editId === id) resetForm();

    // МЫ УБРАЛИ автоматическое удаление категории из categoryStates.
    // Теперь категория ВСЕГДА будет оставаться пустой на экране, как и при Drag-and-Drop.

    chrome.storage.local.set({ phrases: currentPhrases }, () => {
      const searchQuery = document.getElementById("searchInput")?.value || "";
      renderPhrases(searchQuery);
      updateCategoriesDatalist();
    });
  }
}

function resetForm() {
  editId = null;
  document.getElementById("phraseName").value = "";
  document.getElementById("phraseCategory").value = "";
  document.getElementById("phraseText").value = "";
  document.getElementById("formTitle").textContent = "Добавить фразу";
  document.getElementById("saveBtn").textContent = "Сохранить";
  document.getElementById("cancelBtn").classList.add("hidden");
}

function exportPhrases() {
  if (currentPhrases.length === 0) {
    alert("Список фраз пуст!");
    return;
  }
  const dataStr = JSON.stringify(currentPhrases, null, 2);
  const blob = new Blob([dataStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const downloadAnchor = document.createElement("a");
  downloadAnchor.href = url;
  downloadAnchor.download = "quick_phrases_backup.json";
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  document.body.removeChild(downloadAnchor);
  URL.revokeObjectURL(url);
}

function processTextImport() {
  const rawText = document.getElementById("importJsonInput").value.trim();

  if (!rawText) {
    alert("Поле пустое! Скопируйте текст из файла бэкапа и вставьте его туда.");
    return;
  }

  try {
    const importedData = JSON.parse(rawText);
    if (!Array.isArray(importedData)) throw new Error("Неверный формат данных");

    const validPhrases = importedData
      .filter((p) => p && typeof p === "object" && p.name && p.text)
      .map((p) => ({
        id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
        name: String(p.name).trim(),
        category: String(p.category || "Общие").trim(),
        text: String(p.text),
      }));

    if (validPhrases.length === 0) {
      alert("В тексте не обнаружено корректных шаблонов фраз.");
      return;
    }

    if (
      confirm(
        `Найдено ${validPhrases.length} фраз. Объединить их с текущими?\n\n(При нажатии "Отмена" старые фразы будут полностью стерты)`,
      )
    ) {
      currentPhrases = [...currentPhrases, ...validPhrases];
    } else {
      currentPhrases = validPhrases;
      categoryStates = {};
    }

    validPhrases.forEach((p) => {
      categoryStates[p.category] = true;
    });

    chrome.storage.local.set(
      { phrases: currentPhrases, categoryStates },
      () => {
        const searchInput = document.getElementById("searchInput");
        if (searchInput) searchInput.value = "";
        renderPhrases();
        updateCategoriesDatalist();
        toggleImportBox();
        alert("Фразы успешно импортированы!");
      },
    );
  } catch (err) {
    alert(
      "Ошибка чтения JSON. Убедитесь, что скопировали код бэкапа целиком (вместе с квадратными скобками [ ])",
    );
    console.error(err);
  }
}

async function insertPhrase(text) {
  let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  if (
    tab.url.startsWith("chrome://") ||
    tab.url.startsWith("edge://") ||
    tab.url.startsWith("https://google.com")
  ) {
    await navigator.clipboard.writeText(text);
    alert(
      "Автоматическая вставка заблокирована Chrome.\nФраза скопирована в буфер.",
    );
    return;
  }

  chrome.scripting
    .executeScript({
      target: { tabId: tab.id },
      args: [text],
      func: (phrase) => {
        const activeElement = document.activeElement;
        if (
          activeElement &&
          (activeElement.tagName === "INPUT" ||
            activeElement.tagName === "TEXTAREA" ||
            activeElement.isContentEditable)
        ) {
          if (activeElement.value !== undefined) {
            const start = activeElement.selectionStart;
            const end = activeElement.selectionEnd;
            activeElement.value =
              activeElement.value.substring(0, start) +
              phrase +
              activeElement.value.substring(end);
            activeElement.selectionStart = activeElement.selectionEnd =
              start + phrase.length;
            activeElement.dispatchEvent(new Event("input", { bubbles: true }));
            activeElement.dispatchEvent(new Event("change", { bubbles: true }));
          } else {
            const selection = window.getSelection();
            if (selection.rangeCount) {
              const range = selection.getRangeAt(0);
              range.deleteContents();
              const fragment = document.createDocumentFragment();
              const lines = phrase.split("\n");
              lines.forEach((line, index) => {
                if (line.length > 0)
                  fragment.appendChild(document.createTextNode(line));
                if (index < lines.length - 1)
                  fragment.appendChild(document.createElement("br"));
              });
              const lastNode = fragment.lastChild;
              range.insertNode(fragment);
              if (lastNode) {
                range.setStartAfter(lastNode);
                range.setEndAfter(lastNode);
                selection.removeAllRanges();
                selection.addRange(range);
              }
              activeElement.dispatchEvent(
                new Event("input", { bubbles: true }),
              );
            }
          }
        } else {
          navigator.clipboard.writeText(phrase);
        }
      },
    })
    .catch((error) => {
      console.error("Ошибка вставки:", error);
      navigator.clipboard.writeText(text);
    });
}

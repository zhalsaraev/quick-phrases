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
let categoryStates = {}; // Здесь хранятся состояния категорий: { "Работа": true, "Личное": false }

document.addEventListener("DOMContentLoaded", () => {
  // Загружаем фразы и сохраненные состояния категорий
  chrome.storage.local.get(["phrases", "categoryStates"], (result) => {
    if (result.phrases) {
      currentPhrases = result.phrases;
    } else {
      currentPhrases = defaultPhrases;
      chrome.storage.local.set({ phrases: currentPhrases });
    }

    if (result.categoryStates) {
      categoryStates = result.categoryStates;
    }

    renderPhrases();
    updateCategoriesDatalist();
  });

  document.getElementById("saveBtn").addEventListener("click", savePhrase);
  document.getElementById("cancelBtn").addEventListener("click", resetForm);
  document.getElementById("exportBtn").addEventListener("click", exportPhrases);
  document
    .getElementById("importBtn")
    .addEventListener("click", () =>
      document.getElementById("fileInput").click(),
    );
  document
    .getElementById("fileInput")
    .addEventListener("change", importPhrases);
});

function updateCategoriesDatalist() {
  const datalist = document.getElementById("categoriesDataset");
  datalist.innerHTML = "";
  const categories = [
    ...new Set(currentPhrases.map((p) => p.category || "Общие")),
  ];
  categories.forEach((cat) => {
    const option = document.createElement("option");
    option.value = cat;
    datalist.appendChild(option);
  });
}

function renderPhrases() {
  const container = document.getElementById("phrasesList");
  container.innerHTML = "";

  if (currentPhrases.length === 0) {
    container.innerHTML =
      '<p style="color:#666; font-size:13px; margin:5px 0;">Список пуст</p>';
    return;
  }

  const grouped = {};
  currentPhrases.forEach((phrase) => {
    const cat = (phrase.category || "Общие").trim();
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(phrase);
  });

  for (const [categoryName, phrases] of Object.entries(grouped)) {
    const details = document.createElement("details");
    details.className = "category-details";

    // Восстанавливаем состояние: если категория была раскрыта, добавляем атрибут open
    if (categoryStates[categoryName] === true) {
      details.open = true;
    }

    // Слушаем событие переключения спойлера (клики)
    details.addEventListener("toggle", () => {
      categoryStates[categoryName] = details.open;
      chrome.storage.local.set({ categoryStates });
    });

    const summary = document.createElement("summary");
    summary.className = "category-summary";
    summary.textContent = categoryName;
    details.appendChild(summary);

    const contentDiv = document.createElement("div");
    contentDiv.className = "category-content";

    phrases.forEach((phrase) => {
      const row = document.createElement("div");
      row.className = "phrase-row";

      const btnInsert = document.createElement("button");
      btnInsert.className = "btn-insert";
      btnInsert.textContent = phrase.name;
      btnInsert.title = phrase.text;
      btnInsert.addEventListener("click", () => insertPhrase(phrase.text));

      const btnEdit = document.createElement("button");
      btnEdit.className = "btn-action";
      btnEdit.textContent = "✏️";
      btnEdit.addEventListener("click", () =>
        startEdit(phrase.id, categoryName),
      );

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
    // При создании новой фразы автоматически раскрываем эту категорию для наглядности
    categoryStates[category] = true;
  }

  chrome.storage.local.set({ phrases: currentPhrases, categoryStates }, () => {
    renderPhrases();
    updateCategoriesDatalist();
    resetForm();
  });
}

function startEdit(id, currentCategory) {
  const phrase = currentPhrases.find((p) => p.id === id);
  if (!phrase) return;

  editId = id;
  document.getElementById("phraseName").value = phrase.name;
  document.getElementById("phraseCategory").value = phrase.category || "Общие";
  document.getElementById("phraseText").value = phrase.text;

  document.getElementById("formTitle").textContent = "Редактировать фразу";
  document.getElementById("saveBtn").textContent = "Обновить";
  document.getElementById("cancelBtn").classList.remove("hidden");
}

function deletePhrase(id) {
  if (confirm("Удалить эту фразу?")) {
    currentPhrases = currentPhrases.filter((p) => p.id !== id);
    if (editId === id) resetForm();
    chrome.storage.local.set({ phrases: currentPhrases }, () => {
      renderPhrases();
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

// ИСПРАВЛЕННАЯ ФУНКЦИЯ ИМПОРТА
function importPhrases(event) {
  const file = event.target.files[0]; // Исправлено получение файла (добавлен индекс)
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const importedData = JSON.parse(e.target.result);
      if (!Array.isArray(importedData)) throw new Error("Неверный формат");

      const validPhrases = importedData
        .filter((p) => p && typeof p === "object" && p.name && p.text)
        .map((p) => ({
          id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
          name: String(p.name).trim(),
          category: String(p.category || "Общие").trim(),
          text: String(p.text),
        }));

      if (validPhrases.length === 0) {
        alert("Корректных фраз не найдено.");
        return;
      }

      if (
        confirm(
          `Импортировать ${validPhrases.length} фраз в текущий список?\n\nНажмите "ОК" для добавления к текущим.\nНажмите "Отмена" для полной перезаписи базы.`,
        )
      ) {
        // Добавляем к текущим
        currentPhrases = [...currentPhrases, ...validPhrases];
      } else {
        // Перезаписываем список
        currentPhrases = validPhrases;
        categoryStates = {}; // Сбрасываем старые состояния при перезаписи
      }

      // АВТО-РАСКРЫТИЕ: Делаем все импортированные категории открытыми по умолчанию
      validPhrases.forEach((p) => {
        categoryStates[p.category] = true;
      });

      // Сохраняем и фразы, и обновленные состояния категорий
      chrome.storage.local.set(
        { phrases: currentPhrases, categoryStates },
        () => {
          renderPhrases();
          updateCategoriesDatalist();
          alert("Успешно импортировано! Все новые категории раскрыты.");
        },
      );
    } catch (err) {
      alert(
        "Ошибка чтения JSON файла. Убедитесь, что это правильный бэкап расширения.",
      );
      console.error(err);
    }
    event.target.value = "";
  };
  reader.readAsText(file);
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

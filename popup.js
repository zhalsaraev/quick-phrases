// Дефолтные фразы с переносами строк
const defaultPhrases = [
  {
    id: "1",
    name: "Приветствие",
    text: "Здравствуйте!\n\nСпасибо за ваше обращение.\nМы ответим вам в течение 10 минут.",
  },
  {
    id: "2",
    name: "Реквизиты",
    text: "ООО «Компания»\nИНН: 1234567890\nКПП: 123456789\nР/с: 40702810000000000000",
  },
];

let currentPhrases = [];
let editId = null;

document.addEventListener("DOMContentLoaded", () => {
  chrome.storage.local.get(["phrases"], (result) => {
    if (result.phrases) {
      currentPhrases = result.phrases;
    } else {
      currentPhrases = defaultPhrases;
      chrome.storage.local.set({ phrases: currentPhrases });
    }
    renderPhrases();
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

function renderPhrases() {
  const container = document.getElementById("phrasesList");
  container.innerHTML = "";

  if (currentPhrases.length === 0) {
    container.innerHTML =
      '<p style="color:#666; font-size:13px; margin:5px 0;">Список пуст</p>';
    return;
  }

  currentPhrases.forEach((phrase) => {
    const row = document.createElement("div");
    row.className = "phrase-row";

    const btnInsert = document.createElement("button");
    btnInsert.className = "btn-insert";
    btnInsert.textContent = phrase.name;
    // title теперь корректно отобразит переносы благодаря CSS white-space: pre-line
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
    container.appendChild(row);
  });
}

function savePhrase() {
  const nameInput = document.getElementById("phraseName");
  const textInput = document.getElementById("phraseText");

  const name = nameInput.value.trim();
  const text = textInput.value; // Сохраняем как есть, включая переносы строк

  if (!name || !text.trim()) {
    alert("Заполните оба поля!");
    return;
  }

  if (editId) {
    currentPhrases = currentPhrases.map((p) =>
      p.id === editId ? { ...p, name, text } : p,
    );
  } else {
    const newPhrase = {
      id: Date.now().toString(),
      name,
      text,
    };
    currentPhrases.push(newPhrase);
  }

  chrome.storage.local.set({ phrases: currentPhrases }, () => {
    renderPhrases();
    resetForm();
  });
}

function startEdit(id) {
  const phrase = currentPhrases.find((p) => p.id === id);
  if (!phrase) return;

  editId = id;
  document.getElementById("phraseName").value = phrase.name;
  document.getElementById("phraseText").value = phrase.text; // Textarea сама отобразит переносы

  document.getElementById("formTitle").textContent = "Редактировать фразу";
  document.getElementById("saveBtn").textContent = "Обновить";
  document.getElementById("cancelBtn").classList.remove("hidden");
}

function deletePhrase(id) {
  if (confirm("Удалить эту фразу?")) {
    currentPhrases = currentPhrases.filter((p) => p.id !== id);
    if (editId === id) resetForm();
    chrome.storage.local.set({ phrases: currentPhrases }, renderPhrases);
  }
}

function resetForm() {
  editId = null;
  document.getElementById("phraseName").value = "";
  document.getElementById("phraseText").value = "";
  document.getElementById("formTitle").textContent = "Добавить фразу";
  document.getElementById("saveBtn").textContent = "Сохранить";
  document.getElementById("cancelBtn").classList.add("hidden");
}

function exportPhrases() {
  if (currentPhrases.length === 0) {
    alert("Нечего экспортировать, список фраз пуст!");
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

function importPhrases(event) {
  const file = event.target.files[0];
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
          text: String(p.text), // Сохраняем оригинальные переносы строк при импорте
        }));

      if (validPhrases.length === 0) {
        alert("Корректных фраз не найдено.");
        return;
      }

      if (
        confirm(`Импортировать ${validPhrases.length} фраз в текущий список?`)
      ) {
        currentPhrases = [...currentPhrases, ...validPhrases];
      } else {
        currentPhrases = validPhrases;
      }

      chrome.storage.local.set({ phrases: currentPhrases }, () => {
        renderPhrases();
        alert("Успешно импортировано!");
      });
    } catch (err) {
      alert("Ошибка чтения JSON файла.");
    }
    event.target.value = "";
  };
  reader.readAsText(file);
}

// УЛУЧШЕННЫЙ СКРИПТ ВСТАВКИ С ПОДДЕРЖКОЙ МУЛЬТИСТРОК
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
          // 1. Стандартные поля ввода (сохраняют \n нативно)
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
            // 2. Сложные визуальные редакторы (разбираем мультистроки через DocumentFragment)
            const selection = window.getSelection();
            if (selection.rangeCount) {
              const range = selection.getRangeAt(0);
              range.deleteContents();

              const fragment = document.createDocumentFragment();
              const lines = phrase.split("\n");

              lines.forEach((line, index) => {
                if (line.length > 0) {
                  fragment.appendChild(document.createTextNode(line));
                }
                // Добавляем тег переноса строки для всех элементов кроме последнего
                if (index < lines.length - 1) {
                  fragment.appendChild(document.createElement("br"));
                }
              });

              const lastNode = fragment.lastChild;
              range.insertNode(fragment);

              if (lastNode) {
                range.setStartAfter(lastNode);
                range.setEndAfter(lastNode);
                selection.removeAllRanges();
                selection.addRange(range);
              }

              // Оповещаем редактор об изменениях DOM структуры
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

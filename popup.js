// Дефолтные фразы, если хранилище еще пустое
const defaultPhrases = [
  { id: "1", name: "Приветствие", text: "Здравствуйте! Спасибо за обращение." },
  { id: "2", name: "Документы", text: "Документы во вложении к этому письму." },
];

let currentPhrases = [];
let editId = null;

// Инициализация при открытии окна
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

  // Слушатели для экспорта и импорта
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

// Отрисовка списка фраз в интерфейсе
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

// Добавление или сохранение отредактированной фразы
function savePhrase() {
  const nameInput = document.getElementById("phraseName");
  const textInput = document.getElementById("phraseText");

  const name = nameInput.value.trim();
  const text = textInput.value.trim();

  if (!name || !text) {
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

// Переход в режим редактирования
function startEdit(id) {
  const phrase = currentPhrases.find((p) => p.id === id);
  if (!phrase) return;

  editId = id;
  document.getElementById("phraseName").value = phrase.name;
  document.getElementById("phraseText").value = phrase.text;

  document.getElementById("formTitle").textContent = "Редактировать фразу";
  document.getElementById("saveBtn").textContent = "Обновить";
  document.getElementById("cancelBtn").classList.remove("hidden");
}

// Удаление фразы
function deletePhrase(id) {
  if (confirm("Удалить эту фразу?")) {
    currentPhrases = currentPhrases.filter((p) => p.id !== id);
    if (editId === id) resetForm();

    chrome.storage.local.set({ phrases: currentPhrases }, renderPhrases);
  }
}

// Сброс формы в исходное состояние
function resetForm() {
  editId = null;
  document.getElementById("phraseName").value = "";
  document.getElementById("phraseText").value = "";
  document.getElementById("formTitle").textContent = "Добавить фразу";
  document.getElementById("saveBtn").textContent = "Сохранить";
  document.getElementById("cancelBtn").classList.add("hidden");
}

// Функция ЭКСПОРТА фраз в JSON-файл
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

// Функция ИМПОРТА фраз из файла
function importPhrases(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const importedData = JSON.parse(e.target.result);

      // Простая проверка структуры файла
      if (!Array.isArray(importedData)) {
        throw new Error("Файл должен содержать массив данных");
      }

      // Валидация элементов и генерация новых ID во избежание конфликтов
      const validPhrases = importedData
        .filter((p) => p && typeof p === "object" && p.name && p.text)
        .map((p) => ({
          id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
          name: String(p.name).trim(),
          text: String(p.text).trim(),
        }));

      if (validPhrases.length === 0) {
        alert("В файле не найдено корректных фраз.");
        return;
      }

      if (
        confirm(
          `Найдено ${validPhrases.length} фраз. Добавить их к текущему списку?\n(Если нажать "Отмена", они полностью заменят текущие)`,
        )
      ) {
        // Добавляем к текущим
        currentPhrases = [...currentPhrases, ...validPhrases];
      } else {
        // Перезаписываем список
        currentPhrases = validPhrases;
      }

      chrome.storage.local.set({ phrases: currentPhrases }, () => {
        renderPhrases();
        alert("Фразы успешно импортированы!");
      });
    } catch (err) {
      alert(
        "Ошибка при чтении файла. Убедитесь, что это правильный JSON-файл расширения.",
      );
      console.error(err);
    }
    // Сбрасываем инпут, чтобы можно было загрузить тот же файл повторно
    event.target.value = "";
  };
  reader.readAsText(file);
}

// Надежный скрипт вставки текста на страницу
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
      "На системных страницах автоматическая вставка заблокирована Chrome.\nФраза скопирована в буфер обмена!",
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

              const textNode = document.createTextNode(phrase);
              range.insertNode(textNode);

              range.setStartAfter(textNode);
              range.setEndAfter(textNode);
              selection.removeAllRanges();
              selection.addRange(range);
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


"use strict";

const STORAGE_KEY = "contacthub";
const PROFILE_KEY = "contacthub-profile";

let contacts = loadContacts(); 
let currentPhoto = ""; 

function loadContacts() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveContacts() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
  } catch {
    
  }
}


const $ = (id) => document.getElementById(id);


function escapeHtml(value) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, (ch) => map[ch]);
}


function avatarHtml(contact) {
  if (contact.photo) {
    return `<img class="av" src="${contact.photo}" alt="">`;
  }
  return `<div class="av">${escapeHtml(contact.name[0].toUpperCase())}</div>`;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;


function render() {
  const query = $("q").value.trim().toLowerCase();

  
  const visible = contacts
    .filter((c) =>
      [c.name, c.phone, c.email].some((field) => (field || "").toLowerCase().includes(query))
    )
    .sort((a, b) => b.fav - a.fav || a.name.localeCompare(b.name));

  renderStats();
  renderContactList(visible);
  renderQuickList("favBox", contacts.filter((c) => c.fav), "No favorites yet");
  renderQuickList("emgBox", contacts.filter((c) => c.emg), "No emergency contacts");
}

function renderStats() {
  $("sTotal").textContent = contacts.length;
  $("sFav").textContent = contacts.filter((c) => c.fav).length;
  $("sEmg").textContent = contacts.filter((c) => c.emg).length;
  $("sub").textContent = `Manage and organize your ${plural(contacts.length, "contact")}`;
}

function renderContactList(list) {
  $("empty").style.display = list.length ? "none" : "block";

  $("list").innerHTML = list
    .map((c) => {
      const name = escapeHtml(c.name);
      const phone = escapeHtml(c.phone);
      const email = escapeHtml(c.email || "");

      return `
        <div class="contact">
          ${avatarHtml(c)}
          <div class="info">
            <b>${name} ${c.emg ? "❤️" : ""}</b>
            <span>${phone}</span>
            ${email ? `<span>${email}</span>` : ""}
            ${c.grp ? `<span class="tag">${escapeHtml(c.grp)}</span>` : ""}
          </div>
          <a class="ib" href="tel:${phone}" aria-label="Call ${name}" title="Call">📞</a>
          ${email ? `<a class="ib" href="mailto:${email}" aria-label="Email ${name}" title="Email">✉️</a>` : ""}
          <button class="ib" data-action="fav" data-id="${c.id}" aria-label="Toggle favorite">${c.fav ? "⭐" : "☆"}</button>
          <button class="ib" data-action="edit" data-id="${c.id}" aria-label="Edit">✏️</button>
          <button class="ib" data-action="delete" data-id="${c.id}" aria-label="Delete">🗑️</button>
        </div>`;
    })
    .join("");
}


function renderQuickList(boxId, list, emptyText) {
  $(boxId).innerHTML = list.length
    ? list
        .map(
          (c) => `
        <a class="row" href="tel:${escapeHtml(c.phone)}">
          ${avatarHtml(c)}
          <div><b>${escapeHtml(c.name)}</b><span>${escapeHtml(c.phone)}</span></div>
        </a>`
        )
        .join("")
    : `<div class="none">${emptyText}</div>`;
}


function openModal(contact) {
  const c = contact || {};

  $("modalTitle").textContent = contact ? "Edit Contact" : "Add New Contact";
  $("id").value = c.id || "";
  $("name").value = c.name || "";
  $("phone").value = c.phone || "";
  $("email").value = c.email || "";
  $("addr").value = c.addr || "";
  $("grp").value = c.grp || "";
  $("notes").value = c.notes || "";
  $("fav").checked = Boolean(c.fav);
  $("emg").checked = Boolean(c.emg);

  setPhoto(c.photo || "");
  hideError();

  $("overlay").classList.add("open");
  $("name").focus();
}

function closeModal() {
  $("overlay").classList.remove("open");
}

function showError(message) {
  $("err").textContent = message;
  $("err").style.display = "block";
}

function hideError() {
  $("err").style.display = "none";
}


function setPhoto(dataUrl) {
  currentPhoto = dataUrl;
  $("pv").style.display = dataUrl ? "block" : "none";
  $("pv").src = dataUrl;
}


function resizeImage(file, size = 200) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;

      canvas
        .getContext("2d")
        .drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);

      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };

    img.src = url;
  });
}

async function handlePhotoChange(event) {
  const file = event.target.files[0];
  if (!file) return;

  setPhoto(await resizeImage(file));
  event.target.value = ""; 
}


const PHONE_PATTERN = /^\+?[0-9\s\-()]{7,16}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const digitsOnly = (value) => value.replace(/\D/g, "");


function validateContact(data, editingId) {
  if (data.name.length < 2) {
    return "Please enter a full name (at least 2 characters).";
  }
  if (!PHONE_PATTERN.test(data.phone)) {
    return "Please enter a valid phone number, e.g. 01012345678.";
  }
  if (data.email && !EMAIL_PATTERN.test(data.email)) {
    return "Please enter a valid email, e.g. name@example.com.";
  }

  const duplicate = contacts.some(
    (c) => c.id !== editingId && digitsOnly(c.phone) === digitsOnly(data.phone)
  );
  if (duplicate) {
    return "A contact with this phone number already exists.";
  }

  return "";
}


function showSuccess(title, text) {
  if (!window.Swal) return alert(title);

  Swal.fire({
    icon: "success",
    title,
    text,
    confirmButtonColor: "#7c3aed",
    timer: 1800,
    timerProgressBar: true,
  });
}

async function confirmDelete(name) {
  if (!window.Swal) return confirm(`Delete ${name}?`);

  const result = await Swal.fire({
    icon: "warning",
    title: "Are you sure?",
    text: `Do you really want to delete ${name}?`,
    showCancelButton: true,
    confirmButtonText: "Yes, delete",
    cancelButtonText: "Cancel",
    confirmButtonColor: "#e11d48",
  });
  return result.isConfirmed;
}


function handleSave() {
  const data = {
    name: $("name").value.trim(),
    phone: $("phone").value.trim(),
    email: $("email").value.trim(),
    addr: $("addr").value.trim(),
    grp: $("grp").value,
    notes: $("notes").value.trim(),
    photo: currentPhoto,
    fav: $("fav").checked,
    emg: $("emg").checked,
  };

  const editingId = $("id").value;
  const error = validateContact(data, editingId);
  if (error) return showError(error);

  if (editingId) {
    contacts = contacts.map((c) => (c.id === editingId ? { ...c, ...data } : c));
  } else {
    contacts.push({ id: Date.now().toString(36), ...data });
  }

  saveContacts();
  render();
  closeModal();
  showSuccess(
    editingId ? "Contact updated" : "Contact added",
    `${data.name} was ${editingId ? "updated" : "added"} successfully.`
  );
}

async function deleteContact(contact) {
  if (!(await confirmDelete(contact.name))) return;

  contacts = contacts.filter((c) => c !== contact);
  saveContacts();
  render();
  showSuccess("Deleted", `${contact.name} was deleted.`);
}

function handleListClick(event) {
  const button = event.target.closest("button");
  if (!button) return;

  const contact = contacts.find((c) => c.id === button.dataset.id);
  if (!contact) return;

  switch (button.dataset.action) {
    case "fav":
      contact.fav = !contact.fav;
      saveContacts();
      render();
      break;
    case "edit":
      openModal(contact);
      break;
    case "delete":
      deleteContact(contact);
      break;
  }
}


function showProfile(dataUrl) {
  $("profileImg").hidden = !dataUrl;
  $("profileIcon").style.display = dataUrl ? "none" : "block";
  if (dataUrl) $("profileImg").src = dataUrl;
}

async function handleProfileChange(event) {
  const file = event.target.files[0];
  if (!file) return;

  const dataUrl = await resizeImage(file, 120);
  showProfile(dataUrl);
  try {
    localStorage.setItem(PROFILE_KEY, dataUrl);
  } catch {
    
  }
  event.target.value = "";
}


function bindEvents() {
  $("openAdd").addEventListener("click", () => openModal());
  $("close").addEventListener("click", closeModal);
  $("cancel").addEventListener("click", closeModal);
  $("save").addEventListener("click", handleSave)
  $("overlay").addEventListener("click", (e) => {
    if (e.target === $("overlay")) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  $("q").addEventListener("input", render);
  $("list").addEventListener("click", handleListClick);

  $("pbtn").addEventListener("click", () => $("pf").click());
  $("pf").addEventListener("change", handlePhotoChange);

  $("profileBtn").addEventListener("click", () => $("profileFile").click());
  $("profileFile").addEventListener("change", handleProfileChange);
}

bindEvents();
render();
try {
  showProfile(localStorage.getItem(PROFILE_KEY) || "");
} catch {
  showProfile("");
}
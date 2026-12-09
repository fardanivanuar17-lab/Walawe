
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
    getFirestore,
    collection,
    addDoc,
    deleteDoc,
    serverTimestamp,
    setDoc,
    doc,
    getDoc,
    getDocs,
    query,
    where,
    onSnapshot,
    orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ==================================
// 1. KONFIGURASI FIREBASE
// ==================================

const firebaseConfig = {
    apiKey: "AIzaSyAM5tDhMs1hTu-hWQNO2vTGtSewnae1Kko",
    authDomain: "walawe-96e52.firebaseapp.com",
    projectId: "walawe-96e52",
    storageBucket: "walawe-96e52.firebasestorage.app",
    messagingSenderId: "G-S0DP1QKWKS",
    appId: "1:452317724427:web:48d5ea124a093df49fac0e",
};

const appFirebase = initializeApp(firebaseConfig);
const auth = getAuth(appFirebase);
const db = getFirestore(appFirebase);

// ==================================
// 2. MENGAMBIL ELEMEN HTML
// ==================================

const authSection = document.getElementById("authSection");
const chatApp = document.querySelector(".app");

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

const loginSection = document.getElementById("loginSection");
const registerSection = document.getElementById("registerSection");

const showRegister = document.getElementById("showRegister");
const showLogin = document.getElementById("showLogin");

const authMessage = document.getElementById("authMessage");

const logoutButton = document.getElementById("logoutButton");

const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const cameraButton =
    document.getElementById("cameraButton");

const chatPhotoInput =
    document.getElementById("chatPhotoInput");

cameraButton.addEventListener("click", function() {
    chatPhotoInput.click();
});
const messages = document.getElementById("messages");

const chatList = document.getElementById("chatList");
const activeChatName = document.getElementById("activeChatName");
const chatStatus = document.getElementById("chatStatus");

const newChatButton = document.getElementById("newChatButton");
const newChatSection = document.getElementById("newChatSection");
const friendUsername = document.getElementById("friendUsername");
const startChatButton = document.getElementById("startChatButton");

const profilePhoto = document.getElementById("profilePhoto");
const profilePhotoInput = document.getElementById("profilePhotoInput");
const editUsername = document.getElementById("editUsername");
const saveProfileButton = document.getElementById("saveProfileButton");
const profileMessage = document.getElementById("profileMessage");

// ==================================
// 3. VARIABEL APLIKASI
// ==================================

let activeChatId = null;
let unsubscribeMessages = null;
let unsubscribeChatList = null;
let registering = false;

let presenceInterval = null;

// Memperbarui status pengguna
async function updateMyPresence(isOnline) {
    const user = auth.currentUser;

    if (!user) return;

    try {
        await setDoc(
            doc(db, "users", user.uid),
            {
                isOnline: isOnline,
                lastSeen: serverTimestamp()
            },
            { merge: true }
        );
    } catch (error) {
        console.error("Gagal memperbarui status:", error);
    }
}

// Memulai pemantauan status
function startPresence() {
    if (presenceInterval) {
        clearInterval(presenceInterval);
    }

    updateMyPresence(true);

    presenceInterval = setInterval(function() {
        if (document.visibilityState === "visible") {
            updateMyPresence(true);
        }
    }, 30000);
}

// Menghentikan pemantauan status
function stopPresence() {
    if (presenceInterval) {
        clearInterval(presenceInterval);
        presenceInterval = null;
    }

    updateMyPresence(false);
}

// ==================================
// 4. PINDAH LOGIN DAN REGISTER
// ==================================

showRegister.addEventListener("click", function() {
    loginSection.hidden = true;
    registerSection.hidden = false;
    authMessage.textContent = "";
});

showLogin.addEventListener("click", function() {
    registerSection.hidden = true;
    loginSection.hidden = false;
    authMessage.textContent = "";
});

// ==================================
// 5. REGISTER AKUN
// ==================================

registerForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const username = document
        .getElementById("registerUsername")
        .value.trim();

    const email = document
        .getElementById("registerEmail")
        .value.trim();

    const password = document
        .getElementById("registerPassword")
        .value;

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
        authMessage.textContent =
            "Username harus 3-20 karakter, huruf, angka, atau _.";
        return;
    }

    try {
        registering = true;
        authMessage.textContent = "Membuat akun...";

        const credential = await createUserWithEmailAndPassword(
            auth,
            email,
            password
        );

        await setDoc(
            doc(db, "users", credential.user.uid),
            {
                uid: credential.user.uid,
                username: username,
                usernameLower: username.toLowerCase(),
                createdAt: serverTimestamp()
            }
        );

        registerForm.reset();
        authMessage.textContent = "Akun berhasil dibuat!";

        registering = false;

        await showAppForUser(credential.user);

    } catch (error) {
        registering = false;
        console.error(error);

        authMessage.textContent =
            "Gagal membuat akun: " + error.message;
    }
});

// ==================================
// 6. LOGIN
// ==================================

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const email = document
        .getElementById("loginEmail")
        .value.trim();

    const password = document
        .getElementById("loginPassword")
        .value;

    authMessage.textContent = "Sedang masuk...";

    try {
        await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        loginForm.reset();
        authMessage.textContent = "Login berhasil!";

    } catch (error) {
        console.error("Login gagal:", error);

        authMessage.textContent =
            "Login gagal: " + error.message;
    }
});

// ==================================
// 7. MENAMPILKAN APLIKASI SETELAH LOGIN
// ==================================

async function showAppForUser(user) {
    try {
        const profileRef = doc(db, "users", user.uid);
        let profileSnap = await getDoc(profileRef);

        if (!profileSnap.exists()) {
            const username = prompt(
                "Buat username Walawe (3-20 karakter):"
            );

            if (
                !username ||
                !/^[a-zA-Z0-9_]{3,20}$/.test(username.trim())
            ) {
                alert("Username tidak valid.");
                await signOut(auth);
                return;
            }

            const usernameLower = username.trim().toLowerCase();

            const existing = await getDocs(query(
                collection(db, "users"),
                where("usernameLower", "==", usernameLower)
            ));

            if (!existing.empty) {
                alert("Username sudah digunakan.");
                await signOut(auth);
                return;
            }

            await setDoc(profileRef, {
                uid: user.uid,
                username: username.trim(),
                usernameLower: usernameLower,
                createdAt: serverTimestamp()
            });

            profileSnap = await getDoc(profileRef);
        }

        const profile = profileSnap.data();

        if (profile.photoURL) {
            profilePhoto.src = profile.photoURL;
        } else {
            profilePhoto.src =
                "https://placehold.co/100x100/202020/ffffff?text=W";
        }

        authSection.hidden = true;
        chatApp.hidden = false;

        activeChatId = null;
        activeChatName.textContent = "Pilih percakapan";
        messages.innerHTML = "";

        loadChatList();

    } catch (error) {
        console.error("Gagal memuat profil:", error);

        alert("Profil gagal dimuat: " + error.message);
    }
}

// ==================================
// 8. MEMERIKSA STATUS LOGIN
// ==================================

onAuthStateChanged(auth, async function(user) {
    if (registering) return;

    if (user) {
      startPresence();
        await showAppForUser(user);
    } else {
      stopPresence();
        authSection.hidden = false;
        chatApp.hidden = true;

        activeChatId = null;

        if (unsubscribeMessages) {
            unsubscribeMessages();
            unsubscribeMessages = null;
        }

        if (unsubscribeChatList) {
            unsubscribeChatList();
            unsubscribeChatList = null;
        }

        chatList.innerHTML = "";
        messages.innerHTML = "";
        activeChatName.textContent = "Belum ada chat";
    }
});

// ==================================
// 9. MEMUAT DAFTAR CHAT LAMA
// ==================================


function loadChatList() {
    const user = auth.currentUser;

    if (!user) return;

    if (unsubscribeChatList) {
        unsubscribeChatList();
    }

    const chatsQuery = query(
        collection(db, "chats"),
        where("members", "array-contains", user.uid)
    );

    unsubscribeChatList = onSnapshot(
        chatsQuery,
        async function(snapshot) {
            chatList.innerHTML = "";

            for (const chatDoc of snapshot.docs) {
                const chatData = chatDoc.data();

                const friendUid = chatData.members.find(
                    uid => uid !== user.uid
                );

                if (!friendUid) continue;

                const friendSnap = await getDoc(
                    doc(db, "users", friendUid)
                );

                if (!friendSnap.exists()) continue;

                const friend = friendSnap.data();

                const button = document.createElement("button");
                button.type = "button";

                const name = document.createElement("div");
                name.textContent = "@" + friend.username;

                const status = document.createElement("small");

                if (friend.isOnline === true) {
                    status.textContent = "● Online";
                    status.style.color = "#22c55e";
                } else {
                    status.textContent = "● Offline";
                    status.style.color = "#aeb5c5";
                }

                button.appendChild(name);
                button.appendChild(status);

                button.addEventListener("click", function() {
                    openExistingChat(friend);
                });

                chatList.appendChild(button);
            }
        },
        function(error) {
            console.error("Gagal memuat daftar chat:", error);
        }
    );
}


// ==================================
// 10. MEMBUKA CHAT LAMA
// ==================================

async function openExistingChat(friend) {
    const user = auth.currentUser;

    if (!user) return;

    const members = [user.uid, friend.uid].sort();

    activeChatId = members.join("_");

    activeChatName.textContent =
        "Chat dengan @" + friend.username;

    chatStatus.textContent =
        "Percakapan dengan @" + friend.username + " dibuka.";

    if (unsubscribeMessages) {
        unsubscribeMessages();
    }

    const currentChatId = activeChatId;

    const messagesQuery = query(
        collection(db, "chats", currentChatId, "messages"),
        orderBy("createdAt", "asc")
    );

    unsubscribeMessages = onSnapshot(
        messagesQuery,
        function(snapshot) {
            messages.innerHTML = "";

            snapshot.forEach(function(docSnap) {
                const data = docSnap.data();

                const item = document.createElement("div");
                item.className = "message";

                const messageText = document.createElement("span");
                messageText.textContent = data.text;

                item.appendChild(messageText);

                if (data.senderId === user.uid) {
                    const deleteButton =
                        document.createElement("button");

                    deleteButton.textContent = "Hapus";
                    deleteButton.type = "button";

                    deleteButton.addEventListener(
                        "click",
                        async function() {
                            if (!confirm("Hapus pesan ini?")) return;

                            try {
                                await deleteDoc(
                                    doc(
                                        db,
                                        "chats",
                                        currentChatId,
                                        "messages",
                                        docSnap.id
                                    )
                                );
                            } catch (error) {
                                alert(
                                    "Gagal menghapus: " + error.message
                                );
                            }
                        }
                    );

                    item.appendChild(deleteButton);
                }

                messages.appendChild(item);
            });

            messages.scrollTop = messages.scrollHeight;
        },
        function(error) {
            console.error(error);

            chatStatus.textContent =
                "Gagal memuat pesan: " + error.message;
        }
    );
}

// ==================================
// 11. TOMBOL CHAT BARU
// ==================================

newChatButton.addEventListener("click", function() {
    newChatSection.hidden = !newChatSection.hidden;
    chatStatus.textContent = "";
});

// ==================================
// 12. MENCARI TEMAN DAN MEMULAI CHAT
// ==================================

startChatButton.addEventListener("click", async function() {
    const user = auth.currentUser;

    if (!user) {
        chatStatus.textContent = "Silakan login dahulu.";
        return;
    }

    const username = friendUsername.value
        .trim()
        .toLowerCase();

    if (!username) {
        chatStatus.textContent = "Masukkan username teman.";
        return;
    }

    try {
        chatStatus.textContent = "Mencari pengguna...";

        const result = await getDocs(query(
            collection(db, "users"),
            where("usernameLower", "==", username)
        ));

        if (result.empty) {
            chatStatus.textContent = "Pengguna tidak ditemukan.";
            return;
        }

        const friend = result.docs[0].data();

        if (friend.uid === user.uid) {
            chatStatus.textContent =
                "Kamu tidak bisa chat dengan diri sendiri.";
            return;
        }

        const members = [user.uid, friend.uid].sort();
        const chatId = members.join("_");

        await setDoc(
            doc(db, "chats", chatId),
            {
                members: members,
                createdAt: serverTimestamp()
            },
            { merge: true }
        );

        friendUsername.value = "";
        newChatSection.hidden = true;

        await openExistingChat(friend);

        chatStatus.textContent =
            "Chat dengan @" + friend.username + " berhasil dibuka.";

    } catch (error) {
        console.error(error);

        chatStatus.textContent =
            "Gagal membuka chat: " + error.message;
    }
});

// ==================================
// 13. MENGIRIM PESAN
// ==================================

chatForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const user = auth.currentUser;
    const text = messageInput.value.trim();

    if (!user) {
        alert("Silakan login terlebih dahulu.");
        return;
    }

    if (!activeChatId) {
        alert("Pilih percakapan terlebih dahulu.");
        return;
    }

    if (!text) return;

    try {
        await addDoc(
            collection(db, "chats", activeChatId, "messages"),
            {
                text: text,
                senderId: user.uid,
                createdAt: serverTimestamp()
            }
        );

        messageInput.value = "";

    } catch (error) {
        console.error(error);

        alert("Pesan gagal dikirim: " + error.message);
    }
});

// ==================================
// 14. FOTO PROFIL BASE64
// ==================================

profilePhoto.addEventListener("click", function() {
    profilePhotoInput.click();
});

profilePhotoInput.addEventListener("change", function() {
    const user = auth.currentUser;
    const file = profilePhotoInput.files[0];

    if (!user || !file) return;

    if (!file.type.startsWith("image/")) {
        alert("Pilih file gambar.");
        return;
    }

    if (file.size > 500 * 1024) {
        alert("Ukuran foto maksimal 500 KB.");
        return;
    }

    const reader = new FileReader();

    reader.onload = async function() {
        try {
            const photoURL = reader.result;

            await setDoc(
                doc(db, "users", user.uid),
                { photoURL: photoURL },
                { merge: true }
            );

            profilePhoto.src = photoURL;

            alert("Foto profil berhasil disimpan!");

        } catch (error) {
            console.error(error);

            alert("Gagal menyimpan foto: " + error.message);
        }
    };

    reader.readAsDataURL(file);
});

// ==================================
// 15. LOGOUT
// ==================================

logoutButton.addEventListener("click", async function() {
    const yakin = confirm("Apakah kamu yakin ingin keluar?");

    if (!yakin) return;

    try {
        await updateMyPresence(false);
await signOut(auth);
        alert("Kamu berhasil keluar dari Walawe!");
    } catch (error) {
        alert("Gagal keluar: " + error.message);
    }
});

const searchForm = document.getElementById('searchForm');
const departureInput = document.getElementById('departureInput');
const arrivalInput = document.getElementById('arrivalInput');
const dateInput = document.getElementById('dateInput');
const list = document.getElementById('ridesContainer');
const messageContainer = document.getElementById('messageContainer');
const filtersSection = document.getElementById('filtersSection');

// Filtres inputs
const filterEco = document.getElementById('filterEco');
const filterPrice = document.getElementById('filterPrice');
const filterDuration = document.getElementById('filterDuration');
const filterRating = document.getElementById('filterRating');

let allRides = [];
let currentSearchResults = []; // Pour garder en mémoire la recherche active
let currentUser = null; // État de connexion

// Gestion Espace Utilisateur
const userSpaceSection = document.getElementById('userSpace');
const employeeSpaceSection = document.getElementById('employeeSpace');
const adminSpaceSection = document.getElementById('adminSpace');

// Charger les données au démarrage mais ne rien afficher
document.addEventListener('DOMContentLoaded', fetchRides);

searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const departure = departureInput.value.toLowerCase();
    const arrival = arrivalInput.value.toLowerCase();
    const date = dateInput.value;

    // 1. Recherche principale
    currentSearchResults = allRides.filter(ride => 
        ride.departure.toLowerCase() === departure &&
        ride.arrival.toLowerCase() === arrival &&
        ride.date === date &&
        ride.seats > 0
    );

    // Afficher la section filtres si on a fait une recherche
    filtersSection.style.display = 'block';
    
    messageContainer.innerHTML = '';

    // Si aucun résultat, chercher la date la plus proche
    if (currentSearchResults.length === 0) {
        const alternativeRides = allRides.filter(ride => 
            ride.departure.toLowerCase() === departure &&
            ride.arrival.toLowerCase() === arrival &&
            ride.seats > 0
        );

        if (alternativeRides.length > 0) {
            // Trier par proximité de date
            const searchDate = new Date(date);
            alternativeRides.sort((a, b) => {
                const dateA = new Date(a.date);
                const dateB = new Date(b.date);
                return Math.abs(dateA - searchDate) - Math.abs(dateB - searchDate);
            });
            
            currentSearchResults = [alternativeRides[0]]; // Proposer le premier
            messageContainer.innerHTML = `<p style="color: #e65100; text-align: center; font-weight: bold;">Aucun trajet le ${date}. Voici le trajet le plus proche le ${currentSearchResults[0].date} :</p>`;
        } else {
            messageContainer.innerHTML = '<p style="text-align: center;">Aucun trajet trouvé pour cet itinéraire.</p>';
            filtersSection.style.display = 'none'; // Cacher filtres si rien trouvé
        }
    }

    applyFilters(); // Appliquer les filtres (initialement vides)
});

// Écouteurs sur les filtres
[filterEco, filterPrice, filterDuration, filterRating].forEach(input => {
    input.addEventListener('input', applyFilters);
});

function applyFilters() {
    let results = [...currentSearchResults];

    // Filtre Écologique
    if (filterEco.checked) {
        results = results.filter(r => r.is_electric === 1);
    }
    // Filtre Prix Max
    if (filterPrice.value) {
        results = results.filter(r => r.price <= parseFloat(filterPrice.value));
    }
    // Filtre Note Min
    if (filterRating.value) {
        results = results.filter(r => r.driver_rating >= parseFloat(filterRating.value));
    }
    // Filtre Durée Max
    if (filterDuration.value) {
        results = results.filter(r => getDuration(r.departure_time, r.arrival_time) <= parseInt(filterDuration.value));
    }

    renderRides(results);
}

function getDuration(start, end) {
    const [h1, m1] = start.split(':').map(Number);
    const [h2, m2] = end.split(':').map(Number);
    return (h2 * 60 + m2) - (h1 * 60 + m1); // Retourne minutes
}

// Gestion de la Modale
const modal = document.getElementById("detailModal");
const span = document.getElementsByClassName("close-modal")[0];
const modalBody = document.getElementById("modalBody");

// Modale Auth
const authModal = document.getElementById("authModal");
function openAuthModal() { authModal.style.display = "block"; }
function closeAuthModal() { authModal.style.display = "none"; }

// Fermeture modale détail
span.onclick = function() {
  modal.style.display = "none";
}
window.onclick = function(event) {
  if (event.target == modal) {
    modal.style.display = "none";
  }
  if (event.target == authModal) {
    authModal.style.display = "none";
  }
}

function showRideDetails(ride) {
    // Simulation d'avis
    const mockReviews = [
        "Super conducteur, très sympa !",
        "Conduite agréable et ponctuel.",
        "Voiture propre et confortable."
    ];
    const randomReview = mockReviews[Math.floor(Math.random() * mockReviews.length)];

    const duration = getDuration(ride.departure_time, ride.arrival_time);
    const hours = Math.floor(duration / 60);
    const minutes = duration % 60;
    const durationStr = `${hours}h${minutes > 0 ? minutes : ''}`;

    modalBody.innerHTML = `
        <h2>Détails du voyage</h2>
        <div style="display:flex; align-items:center; gap:15px; margin-bottom:20px;">
            <img src="${ride.driver_photo}" style="border-radius:50%; width:60px;">
            <div>
                <h3>${ride.driver_name}</h3>
                <p>Note : ${ride.driver_rating}/5 ⭐</p>
            </div>
        </div>
        
        <div style="background:#f9f9f9; padding:15px; border-radius:5px; margin-bottom:15px;">
            <p><strong>Départ :</strong> ${ride.departure} à ${ride.departure_time}</p>
            <p><strong>Arrivée :</strong> ${ride.arrival} à ${ride.arrival_time}</p>
            <p><strong>Durée :</strong> ${durationStr}</p>
            <p><strong>Prix :</strong> ${ride.price} €</p>
            <p><strong>Places restantes :</strong> ${ride.seats}</p>
        </div>

        <h3>Véhicule</h3>
        <p>${ride.car_brand} ${ride.car_model} (${ride.is_electric ? '⚡ Électrique' : '⛽ Thermique'})</p>

        <h3>Préférences du conducteur</h3>
        <p>${ride.preferences}</p>

        <h3>Dernier avis</h3>
        <p><em>"${randomReview}"</em></p>

        <button id="participateBtn" style="width:100%; margin-top:20px; background-color:#2e7d32;">Participer (Réserver)</button>
    `;
    modal.style.display = "block";

    // US 6: Logique de participation
    document.getElementById('participateBtn').onclick = () => handleParticipation(ride);
}

async function handleParticipation(ride) {
    // Vérification connexion
    if (!currentUser) {
        alert("Vous devez être connecté pour participer.");
        modal.style.display = "none";
        openAuthModal();
        return;
    }

    // Vérification crédits
    if (currentUser.credits < ride.price) {
        alert(`Crédits insuffisants. Vous avez ${currentUser.credits} crédits, le trajet coûte ${ride.price}.`);
        return;
    }

    // Double confirmation
    if (confirm(`Confirmez-vous la réservation pour ${ride.price} crédits ?\nIl vous restera ${currentUser.credits - ride.price} crédits.`)) {
        if (confirm("Êtes-vous vraiment sûr de vouloir valider ce trajet ?")) {
            try {
                const res = await fetch('/api/book', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId: currentUser.id, rideId: ride.id, price: ride.price })
                });
                const data = await res.json();
                
                if (data.success) {
                    alert("Réservation confirmée !");
                    currentUser.credits = data.newCredits;
                    updateUserUI();
                    modal.style.display = "none";
                    fetchRides(); // Rafraîchir les places
                } else {
                    alert("Erreur: " + data.error);
                }
            } catch (e) {
                console.error(e);
            }
        }
    }
}

// --- Gestion Authentification & Profil ---

document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
    });
    const data = await res.json();

    if (data.error) {
        alert(data.error);
    } else {
        currentUser = data;
        updateUserUI();
        closeAuthModal();
        alert(`Bienvenue ${currentUser.pseudo} !`);
    }
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pseudo = document.getElementById('regPseudo').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;

    // Validation mot de passe sécurisé (US 7)
    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/;
    if (!passwordRegex.test(password)) {
        alert("Le mot de passe doit contenir au moins 8 caractères et un chiffre.");
        return;
    }

    const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pseudo, email, password })
    });
    const data = await res.json();

    if (data.error) {
        alert(data.error);
    } else {
        currentUser = data;
        updateUserUI();
        closeAuthModal();
        alert("Compte créé avec succès ! Vous avez 20 crédits.");
    }
});

function updateUserUI() {
    if (currentUser) {
        document.getElementById('navLogin').style.display = 'none';
        document.getElementById('navUser').style.display = 'block';
        document.getElementById('navLogout').style.display = 'block';
        document.getElementById('userCreditsDisplay').textContent = currentUser.credits;

        // Gestion affichage selon rôle
        if (currentUser.role === 'employe') {
            document.getElementById('navEmployee').style.display = 'block';
        }
        if (currentUser.role === 'admin') {
            document.getElementById('navAdmin').style.display = 'block';
        }
    }
}

async function fetchRides() {
    try {
        const res = await fetch('/api/rides');
        allRides = await res.json();
        // On n'appelle pas renderRides ici pour respecter "Par défaut, aucun covoiturage est visible"
    } catch (error) {
        console.error("Erreur lors du chargement des trajets:", error);
    }
}

function renderRides(rides) {
    list.innerHTML = '';
    rides.forEach(ride => {
        const li = document.createElement('li');
        
        const ecoLabel = ride.is_electric ? '<span class="eco-tag">🌿 Écologique</span>' : '';
        
        li.innerHTML = `
            <div class="ride-header">
                <div class="driver-info">
                    <img src="${ride.driver_photo}" alt="${ride.driver_name}">
                    <div>
                        <strong>${ride.driver_name}</strong> (Note: ${ride.driver_rating}/5)
                    </div>
                </div>
                <div class="price"><strong>${ride.price} €</strong></div>
            </div>
            <div class="ride-details">
                <p><strong>${ride.departure}</strong> (${ride.departure_time}) ➝ <strong>${ride.arrival}</strong> (${ride.arrival_time})</p>
                <p>Date : ${ride.date} | Places restantes : ${ride.seats}</p>
                ${ecoLabel}
            </div>
        `;
        
        const deleteBtn = document.createElement('button');
        deleteBtn.textContent = 'Détail';
        deleteBtn.style.backgroundColor = '#2196f3'; // Bleu pour réserver
        deleteBtn.style.marginTop = '10px';
        deleteBtn.style.width = '100%';
        deleteBtn.onclick = () => showRideDetails(ride);
        
        li.appendChild(deleteBtn);
        list.appendChild(li);
    });
}

// US 8: Logique Espace Utilisateur
function showUserSpace() {
    document.getElementById('rides').style.display = 'none';
    document.getElementById('filtersSection').style.display = 'none';
    document.querySelector('.ride-list').style.display = 'none';
    document.querySelector('.presentation').style.display = 'none';
    employeeSpaceSection.style.display = 'none';
    adminSpaceSection.style.display = 'none';
    userSpaceSection.style.display = 'block';
}

function logout() {
    currentUser = null;
    location.reload(); // Recharger pour réinitialiser l'état
}

// Affichage dynamique des champs chauffeur
const roleSelect = document.getElementById('roleSelect');
const driverFields = document.getElementById('driverFields');

roleSelect.addEventListener('change', () => {
    if (roleSelect.value === 'chauffeur' || roleSelect.value === 'both') {
        driverFields.style.display = 'block';
    } else {
        driverFields.style.display = 'none';
    }
});

document.getElementById('userProfileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    const formData = {
        role: roleSelect.value,
        license_plate: document.getElementById('licensePlate').value,
        registration_date: document.getElementById('registrationDate').value,
        brand: document.getElementById('carBrand').value,
        model: document.getElementById('carModel').value,
        color: document.getElementById('carColor').value,
        seats: document.getElementById('carSeats').value,
        preferences: (document.getElementById('prefSmoking').checked ? 'Fumeur ' : '') + (document.getElementById('prefAnimals').checked ? 'Animaux' : '')
    };

    await fetch(`/api/user/${currentUser.id}/vehicle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
    });
    alert("Profil mis à jour !");
});

// --- US 12: Logique Employé ---
async function showEmployeeSpace() {
    hideAllSections();
    employeeSpaceSection.style.display = 'block';
    loadReviews();
    loadIncidents();
}

async function loadReviews() {
    const res = await fetch('/api/employee/reviews');
    const reviews = await res.json();
    const list = document.getElementById('reviewsList');
    list.innerHTML = '';
    
    reviews.forEach(review => {
        const li = document.createElement('li');
        li.innerHTML = `
            <strong>${review.author_name}</strong> a noté un trajet : ${review.rating}/5 <br>
            <em>"${review.comment}"</em> <br>
            <button onclick="moderateReview(${review.id}, 'approved')" style="background:#4caf50; width:auto; margin-right:5px;">Valider</button>
            <button onclick="moderateReview(${review.id}, 'rejected')" style="background:#f44336; width:auto;">Refuser</button>
        `;
        list.appendChild(li);
    });
}

async function moderateReview(id, status) {
    await fetch(`/api/employee/reviews/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
    });
    loadReviews();
}

async function loadIncidents() {
    const res = await fetch('/api/employee/incidents');
    const incidents = await res.json();
    const list = document.getElementById('incidentsList');
    list.innerHTML = '';

    incidents.forEach(inc => {
        const li = document.createElement('li');
        li.style.borderColor = '#f44336';
        li.innerHTML = `
            <strong>Incident sur le trajet du ${inc.date} (${inc.departure} -> ${inc.arrival})</strong><br>
            Signalé par : ${inc.reporter_name} (${inc.reporter_email})<br>
            Description : ${inc.description}
        `;
        list.appendChild(li);
    });
}

// --- US 13: Logique Admin ---
async function showAdminSpace() {
    hideAllSections();
    adminSpaceSection.style.display = 'block';
    loadStats();
}

document.getElementById('createEmployeeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pseudo = document.getElementById('empPseudo').value;
    const email = document.getElementById('empEmail').value;
    const password = document.getElementById('empPassword').value;

    const res = await fetch('/api/admin/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pseudo, email, password })
    });
    const data = await res.json();
    if (data.success) alert("Compte employé créé !");
    else alert("Erreur : " + data.error);
});

async function suspendUser() {
    const email = document.getElementById('suspendEmail').value;
    if (!email) return;
    if (!confirm("Voulez-vous vraiment suspendre cet utilisateur ?")) return;

    const res = await fetch(`/api/admin/users/${email}/suspend`, { method: 'PUT' });
    const data = await res.json();
    if (data.success) alert("Utilisateur suspendu.");
    else alert("Erreur ou utilisateur introuvable.");
}

async function loadStats() {
    const res = await fetch('/api/admin/stats');
    const stats = await res.json();

    document.getElementById('totalCreditsDisplay').textContent = stats.totalCredits || 0;

    // Graphique Covoiturages
    new Chart(document.getElementById('ridesChart'), {
        type: 'bar',
        data: {
            labels: stats.ridesPerDay.map(d => d.date),
            datasets: [{
                label: 'Nombre de covoiturages',
                data: stats.ridesPerDay.map(d => d.count),
                backgroundColor: '#4caf50'
            }]
        }
    });

    // Graphique Crédits
    new Chart(document.getElementById('creditsChart'), {
        type: 'line',
        data: {
            labels: stats.creditsPerDay.map(d => d.date),
            datasets: [{
                label: 'Crédits gagnés',
                data: stats.creditsPerDay.map(d => d.total_credits),
                borderColor: '#2e7d32',
                fill: false
            }]
        }
    });
}

function hideAllSections() {
    document.getElementById('rides').style.display = 'none';
    document.getElementById('filtersSection').style.display = 'none';
    document.querySelector('.ride-list').style.display = 'none';
    document.querySelector('.presentation').style.display = 'none';
    userSpaceSection.style.display = 'none';
    employeeSpaceSection.style.display = 'none';
    adminSpaceSection.style.display = 'none';
}
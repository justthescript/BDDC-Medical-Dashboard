// app.js - Main Application Logic

// ---------------------------------------------------------------------------
// Global state
// ---------------------------------------------------------------------------
let allPets = [];
let allFacilities = [];
let allFosters = [];
let allAppointments = [];
let selectedPetsData = [];

// ---------------------------------------------------------------------------
// Initialise
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async function () {
    document.getElementById('appointment-date').valueAsDate = new Date();

    if (!isSupabaseConfigured()) {
        showConfigWarning();
        setupEventListeners();
        return;
    }

    try {
        await Promise.all([loadFacilities(), loadPets(), loadAppointments()]);
        setConnectionStatus(true);
    } catch (e) {
        console.error(e);
        setConnectionStatus(false);
    }

    setupEventListeners();
});

// ---------------------------------------------------------------------------
// Supabase config check
// ---------------------------------------------------------------------------
function isSupabaseConfigured() {
    return CONFIG.SUPABASE_URL &&
           CONFIG.SUPABASE_KEY &&
           CONFIG.SUPABASE_URL !== 'YOUR_SUPABASE_URL_HERE' &&
           CONFIG.SUPABASE_KEY !== 'YOUR_SUPABASE_ANON_KEY_HERE';
}

function showConfigWarning() {
    const msg = `
        <div class="bg-yellow-50 border-2 border-yellow-300 rounded-lg p-6 text-center">
            <p class="text-xl font-bold text-yellow-800 mb-2">Supabase Not Configured</p>
            <p class="text-yellow-700 mb-4">
                Open <code class="bg-yellow-100 px-2 py-1 rounded">index.html</code>
                and set your Supabase project URL and anon key in the <code class="bg-yellow-100 px-2 py-1 rounded">CONFIG</code> object.
            </p>
        </div>`;
    document.getElementById('pet-cards-container').innerHTML = msg;
    document.getElementById('dashboard-pet-list').innerHTML = msg;
    document.getElementById('attention-list').innerHTML = msg;
    const fs = document.getElementById('facility-select');
    fs.innerHTML = '<option value="">-- Configure Supabase first --</option>';
    setConnectionStatus(false);
}

// ---------------------------------------------------------------------------
// Connection status indicator
// ---------------------------------------------------------------------------
function setConnectionStatus(ok) {
    const dot = document.getElementById('status-dot');
    const text = document.getElementById('status-text');
    if (ok) {
        dot.className = 'w-2 h-2 rounded-full bg-green-400';
        text.textContent = 'Connected';
    } else {
        dot.className = 'w-2 h-2 rounded-full bg-red-400';
        text.textContent = 'Disconnected';
    }
}

function updateLastRefresh() {
    document.getElementById('last-refresh').textContent =
        'Updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// ---------------------------------------------------------------------------
// Tab navigation
// ---------------------------------------------------------------------------
function switchTab(tabName) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
    document.getElementById('tab-' + tabName).classList.remove('hidden');

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('tab-active');
        btn.classList.add('text-blue-200');
    });
    const activeBtn = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
    if (activeBtn) {
        activeBtn.classList.add('tab-active');
        activeBtn.classList.remove('text-blue-200');
    }
}

// ---------------------------------------------------------------------------
// Toast notifications
// ---------------------------------------------------------------------------
function showToast(message, type) {
    type = type || 'info';
    const colors = {
        info: 'bg-blue-600',
        success: 'bg-green-600',
        error: 'bg-red-600',
        warning: 'bg-yellow-500 text-yellow-900'
    };
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast px-4 py-2 rounded-lg shadow-lg text-white text-sm ' + (colors[type] || colors.info);
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(function () { toast.remove(); }, 3000);
}

// ---------------------------------------------------------------------------
// Load facilities
// ---------------------------------------------------------------------------
async function loadFacilities() {
    try {
        allFacilities = await fetchFacilities();
        populateFacilityDropdown();
    } catch (error) {
        console.error('Error loading facilities:', error);
        var select = document.getElementById('facility-select');
        select.innerHTML = '<option value="">-- Failed to load facilities --</option>';
        var container = document.getElementById('pet-cards-container');
        if (!container.querySelector('.facility-error')) {
            var errorDiv = document.createElement('div');
            errorDiv.className = 'facility-error bg-red-50 border border-red-300 rounded-lg p-4 mb-4';
            errorDiv.innerHTML =
                '<p class="font-semibold text-red-800">Failed to load facilities</p>' +
                '<p class="text-sm text-red-700 mt-1">' + (error.message || 'Check credentials and that the <strong>facilities</strong> table exists.') + '</p>';
            container.prepend(errorDiv);
        }
    }
}

function populateFacilityDropdown() {
    var select = document.getElementById('facility-select');
    select.innerHTML = '<option value="">-- Select Facility --</option>';
    allFacilities.forEach(function (facility) {
        var option = document.createElement('option');
        option.value = facility.facility_id;
        option.textContent = facility.name + (facility.abbreviation ? ' (' + facility.abbreviation + ')' : '');
        select.appendChild(option);
    });
}

// ---------------------------------------------------------------------------
// Load pets
// ---------------------------------------------------------------------------
async function loadPets() {
    try {
        allPets = await fetchPets();

        // Load vaccines in parallel
        var vaccinePromises = allPets.map(function (pet) {
            return fetchPetVaccines(pet.pet_id).then(function (v) { pet.vaccines = v; });
        });
        await Promise.all(vaccinePromises);

        // Try to load fosters (non-blocking)
        try {
            allFosters = await fetchAllFosters();
        } catch (e) { allFosters = []; }

        // Render everything
        renderPetCards();
        renderDashboardPetList();
        renderAttentionPanel();
        updateCounts();
        updateLastRefresh();
        showToast('Pet data refreshed', 'success');
    } catch (error) {
        console.error('Error loading pets:', error);
        var msg = '<div class="bg-red-50 border border-red-300 rounded-lg p-4 text-center">' +
            '<p class="font-semibold text-red-800">Failed to load pets</p>' +
            '<p class="text-sm text-red-700 mt-1">' + (error.message || 'Check your database connection.') + '</p></div>';
        document.getElementById('pet-cards-container').innerHTML = msg;
        document.getElementById('dashboard-pet-list').innerHTML = msg;
    }
}

// ---------------------------------------------------------------------------
// Load appointments
// ---------------------------------------------------------------------------
async function loadAppointments() {
    try {
        allAppointments = await fetchAllAppointments();
        renderAppointmentsList();
        var upcoming = allAppointments.filter(function (a) {
            return a.appointment_date >= new Date().toISOString().split('T')[0];
        });
        document.getElementById('upcoming-appt-count').textContent = upcoming.length;
    } catch (error) {
        console.warn('Could not load appointments:', error);
        document.getElementById('appointments-list').innerHTML =
            '<div class="p-6 text-center text-gray-400 text-sm">No appointments found. Process a batch to create one.</div>';
    }
}

// ---------------------------------------------------------------------------
// Counts & stats
// ---------------------------------------------------------------------------
function updateCounts() {
    document.getElementById('total-pets').textContent = allPets.length;

    var overdueCount = 0;
    var dueSoonCount = 0;
    var currentCount = 0;

    allPets.forEach(function (pet) {
        var petUrgency = getPetUrgency(pet);
        if (petUrgency === 'overdue') overdueCount++;
        else if (petUrgency === 'due_soon') dueSoonCount++;
        else currentCount++;
    });

    document.getElementById('overdue-count').textContent = overdueCount;
    document.getElementById('due-soon-count').textContent = dueSoonCount;
    document.getElementById('current-count').textContent = currentCount;
}

function getPetUrgency(pet) {
    var dominated = 'current';
    var allProcedures = getProceduresList(pet.species, pet.sex);
    allProcedures.forEach(function (proc) {
        var status = getProcedureStatus(pet, proc);
        if (status && status.type === 'overdue') dominated = 'overdue';
        else if (status && status.type === 'due_soon' && dominated !== 'overdue') dominated = 'due_soon';
        else if (status && status.type === 'needed' && dominated !== 'overdue') dominated = 'overdue';
    });
    return dominated;
}

// ---------------------------------------------------------------------------
// Attention panel (dashboard)
// ---------------------------------------------------------------------------
function renderAttentionPanel() {
    var items = [];
    allPets.forEach(function (pet) {
        var allProcs = getProceduresList(pet.species, pet.sex);
        allProcs.forEach(function (proc) {
            var status = getProcedureStatus(pet, proc);
            if (status && (status.type === 'overdue' || status.type === 'needed')) {
                items.push({ pet: pet, procedure: proc, status: status, priority: 1 });
            } else if (status && status.type === 'due_soon') {
                items.push({ pet: pet, procedure: proc, status: status, priority: 2 });
            }
        });
    });

    // Sort: overdue first, then due_soon
    items.sort(function (a, b) { return a.priority - b.priority; });

    document.getElementById('attention-badge').textContent = items.length;

    var list = document.getElementById('attention-list');
    if (items.length === 0) {
        list.innerHTML = '<div class="p-6 text-center text-green-600 font-medium text-sm">All pets are up to date! No items need attention.</div>';
        return;
    }

    var html = '';
    items.forEach(function (item) {
        var bgClass = item.priority === 1 ? 'bg-red-50 hover:bg-red-100' : 'bg-yellow-50 hover:bg-yellow-100';
        var dotClass = item.priority === 1 ? 'bg-red-500' : 'bg-yellow-500';
        var foster = getFosterForPet(item.pet.pet_id);
        var fosterHtml = foster
            ? '<span class="text-xs text-gray-500 ml-2">Foster: ' + escapeHtml(foster.name || foster.foster_name || 'Unknown') + '</span>'
            : '';

        html += '<div class="flex items-center justify-between px-4 py-2.5 ' + bgClass + ' transition cursor-pointer" onclick="scrollToPetInBatch(\'' + item.pet.pet_id + '\')">'
            + '<div class="flex items-center space-x-3">'
            + '<span class="w-2 h-2 rounded-full ' + dotClass + ' flex-shrink-0"></span>'
            + '<div>'
            + '<span class="font-medium text-sm text-gray-800">' + escapeHtml(item.pet.name) + '</span>'
            + '<span class="text-xs text-gray-500 ml-1">(' + escapeHtml(item.pet.breed) + ')</span>'
            + fosterHtml
            + '</div>'
            + '</div>'
            + '<div class="text-right">'
            + '<span class="text-xs font-medium ' + item.status.color + '">' + escapeHtml(item.procedure) + '</span>'
            + '<p class="text-xs ' + item.status.color + '">' + escapeHtml(item.status.text) + '</p>'
            + '</div>'
            + '</div>';
    });
    list.innerHTML = html;
}

function scrollToPetInBatch(petId) {
    switchTab('batch');
    setTimeout(function () {
        var card = document.getElementById('pet-card-' + petId);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
}

// ---------------------------------------------------------------------------
// Dashboard pet list
// ---------------------------------------------------------------------------
function renderDashboardPetList() {
    filterPets();
}

function filterPets() {
    var search = (document.getElementById('pet-search').value || '').toLowerCase();
    var species = document.getElementById('species-filter').value;
    var urgencyFilter = document.getElementById('status-filter').value;

    var filtered = allPets.filter(function (pet) {
        if (search && pet.name.toLowerCase().indexOf(search) === -1 && pet.breed.toLowerCase().indexOf(search) === -1) return false;
        if (species && pet.species !== species) return false;
        if (urgencyFilter) {
            var urg = getPetUrgency(pet);
            if (urgencyFilter === 'overdue' && urg !== 'overdue') return false;
            if (urgencyFilter === 'due_soon' && urg !== 'due_soon') return false;
            if (urgencyFilter === 'current' && urg !== 'current') return false;
        }
        return true;
    });

    // Sort: overdue -> due_soon -> current
    var urgencyOrder = { overdue: 0, due_soon: 1, current: 2 };
    filtered.sort(function (a, b) {
        return (urgencyOrder[getPetUrgency(a)] || 2) - (urgencyOrder[getPetUrgency(b)] || 2);
    });

    var container = document.getElementById('dashboard-pet-list');
    document.getElementById('filter-count').textContent = 'Showing ' + filtered.length + ' of ' + allPets.length + ' pets';

    if (filtered.length === 0) {
        container.innerHTML = '<div class="p-6 text-center text-gray-400 text-sm">No pets match your filters.</div>';
        return;
    }

    var html = '';
    filtered.forEach(function (pet) {
        var urgency = getPetUrgency(pet);
        var urgencyDot = urgency === 'overdue' ? 'bg-red-500' : urgency === 'due_soon' ? 'bg-yellow-500' : 'bg-green-500';
        var urgencyBg = urgency === 'overdue' ? 'border-l-4 border-red-400' : urgency === 'due_soon' ? 'border-l-4 border-yellow-400' : 'border-l-4 border-green-400';
        var needed = getNeededProcedures(pet);
        var foster = getFosterForPet(pet.pet_id);

        html += '<div class="px-4 py-3 hover:bg-gray-50 transition cursor-pointer ' + urgencyBg + '" onclick="toggleDashboardExpand(\'' + pet.pet_id + '\')">'
            + '<div class="flex items-center justify-between">'
            + '<div class="flex items-center space-x-3">'
            + '<span class="w-2.5 h-2.5 rounded-full ' + urgencyDot + ' flex-shrink-0"></span>'
            + '<div>'
            + '<span class="font-semibold text-sm text-gray-800">' + escapeHtml(pet.name) + '</span>'
            + '<span class="text-xs text-gray-500 ml-1">' + escapeHtml(pet.breed) + ' &middot; ' + escapeHtml(pet.species) + ' &middot; ' + escapeHtml(pet.sex) + '</span>'
            + (foster ? '<span class="text-xs text-blue-600 ml-2">Foster: ' + escapeHtml(foster.name || foster.foster_name || '') + '</span>' : '')
            + '</div>'
            + '</div>'
            + '<div class="flex items-center space-x-3">'
            + (needed.length > 1
                ? '<span class="text-xs font-medium px-2 py-0.5 rounded-full ' + (urgency === 'overdue' ? 'bg-red-100 text-red-700' : urgency === 'due_soon' ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700') + '">' + (needed.length - 1) + ' needed</span>'
                : '<span class="text-xs font-medium px-2 py-0.5 rounded-full bg-green-100 text-green-700">Up to date</span>')
            + '<svg class="w-4 h-4 text-gray-400 transform transition-transform expand-arrow" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>'
            + '</div>'
            + '</div>'
            + '<div id="expand-' + pet.pet_id + '" class="hidden mt-3 pl-6 text-sm">'
            + renderDashboardPetDetail(pet, foster)
            + '</div>'
            + '</div>';
    });
    container.innerHTML = html;
}

function toggleDashboardExpand(petId) {
    var el = document.getElementById('expand-' + petId);
    if (el) el.classList.toggle('hidden');
}

function renderDashboardPetDetail(pet, foster) {
    var html = '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">';

    // Pet info
    html += '<div>'
        + '<p class="text-xs text-gray-500 uppercase font-medium mb-1">Pet Details</p>'
        + '<p class="text-xs">DOB: ' + new Date(pet.date_of_birth).toLocaleDateString() + ' &middot; Weight: ' + pet.weight + ' lbs</p>'
        + (pet.microchip_number ? '<p class="text-xs">Microchip: ' + escapeHtml(pet.microchip_number) + '</p>' : '<p class="text-xs text-yellow-600">No microchip on file</p>');

    // Foster info
    if (foster) {
        html += '<p class="text-xs text-gray-500 uppercase font-medium mt-2 mb-1">Foster Contact</p>'
            + '<p class="text-xs">' + escapeHtml(foster.name || foster.foster_name || 'Unknown') + '</p>';
        if (foster.email || foster.foster_email) {
            var email = foster.email || foster.foster_email;
            html += '<p class="text-xs"><a href="mailto:' + escapeHtml(email) + '" class="text-blue-600 underline">' + escapeHtml(email) + '</a></p>';
        }
        if (foster.phone || foster.foster_phone) {
            var phone = foster.phone || foster.foster_phone;
            html += '<p class="text-xs"><a href="tel:' + escapeHtml(phone) + '" class="text-blue-600 underline">' + escapeHtml(phone) + '</a></p>';
        }
    }
    html += '</div>';

    // Vaccine / procedure status
    html += '<div>'
        + '<p class="text-xs text-gray-500 uppercase font-medium mb-1">Procedure Status</p>';
    var allProcs = getProceduresList(pet.species, pet.sex);
    allProcs.forEach(function (proc) {
        var status = getProcedureStatus(pet, proc);
        var color = status ? status.color : 'text-gray-500';
        var statusText = status ? status.text : 'No data';
        html += '<div class="flex justify-between text-xs py-0.5">'
            + '<span>' + escapeHtml(proc) + '</span>'
            + '<span class="' + color + ' font-medium">' + escapeHtml(statusText) + '</span>'
            + '</div>';
    });
    html += '</div></div>';

    // Quick actions
    html += '<div class="flex gap-2 mt-3 pt-2 border-t border-gray-100">';
    html += '<button onclick="event.stopPropagation(); scrollToPetInBatch(\'' + pet.pet_id + '\')" class="text-xs bg-blue-100 text-blue-700 px-3 py-1 rounded hover:bg-blue-200 transition">Schedule Appointment</button>';
    if (foster && (foster.email || foster.foster_email)) {
        var fEmail = foster.email || foster.foster_email;
        html += '<a href="mailto:' + escapeHtml(fEmail) + '?subject=Appointment Reminder - ' + escapeHtml(pet.name) + '&body=Hi ' + escapeHtml(foster.name || foster.foster_name || '') + ',%0A%0AThis is a reminder that ' + escapeHtml(pet.name) + ' has upcoming veterinary needs.%0A%0AThank you,%0A' + escapeHtml(CONFIG.ORGANIZATION_NAME) + '" onclick="event.stopPropagation()" class="text-xs bg-green-100 text-green-700 px-3 py-1 rounded hover:bg-green-200 transition">Email Foster Reminder</a>';
    }
    if (foster && (foster.phone || foster.foster_phone)) {
        var fPhone = foster.phone || foster.foster_phone;
        html += '<a href="sms:' + escapeHtml(fPhone) + '?body=Hi, this is ' + escapeHtml(CONFIG.ORGANIZATION_NAME) + '. Reminder: ' + escapeHtml(pet.name) + ' has upcoming vet needs. Please contact us to schedule." onclick="event.stopPropagation()" class="text-xs bg-purple-100 text-purple-700 px-3 py-1 rounded hover:bg-purple-200 transition">Text Foster</a>';
    }
    html += '</div>';

    return html;
}

function filterByUrgency(urgency) {
    document.getElementById('status-filter').value = urgency;
    filterPets();
    // Scroll to pet list
    document.getElementById('dashboard-pet-list').scrollIntoView({ behavior: 'smooth' });
}

// ---------------------------------------------------------------------------
// Appointments list
// ---------------------------------------------------------------------------
function renderAppointmentsList() {
    var container = document.getElementById('appointments-list');
    if (allAppointments.length === 0) {
        container.innerHTML = '<div class="p-8 text-center"><p class="text-gray-400 text-sm mb-2">No appointments found.</p><p class="text-xs text-gray-400">Go to "New Batch Appointment" to schedule one.</p></div>';
        return;
    }

    var today = new Date().toISOString().split('T')[0];
    var html = '';
    allAppointments.forEach(function (appt) {
        var isPast = appt.appointment_date < today;
        var isToday = appt.appointment_date === today;
        var pet = allPets.find(function (p) { return p.pet_id === appt.pet_id; });
        var petName = pet ? pet.name : (appt.pet_id || 'Unknown');
        var facility = allFacilities.find(function (f) { return f.facility_id === appt.facility_id; });
        var facilityName = facility ? facility.name : (appt.facility_id || 'Unknown facility');
        var procedures = Array.isArray(appt.procedures) ? appt.procedures.join(', ') : (appt.procedures || '');
        var statusBadge = appt.status === 'scheduled'
            ? '<span class="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">Scheduled</span>'
            : '<span class="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">' + escapeHtml(appt.status || 'Unknown') + '</span>';

        var bgClass = isToday ? 'bg-blue-50' : isPast ? 'bg-gray-50 opacity-75' : '';

        html += '<div class="px-4 py-3 ' + bgClass + '">'
            + '<div class="flex items-center justify-between">'
            + '<div>'
            + '<span class="font-semibold text-sm">' + escapeHtml(petName) + '</span>'
            + (isToday ? ' <span class="text-xs bg-blue-600 text-white px-1.5 py-0.5 rounded ml-1">TODAY</span>' : '')
            + '<p class="text-xs text-gray-500">' + new Date(appt.appointment_date + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) + ' at ' + escapeHtml(facilityName) + '</p>'
            + '<p class="text-xs text-gray-400 mt-0.5">' + escapeHtml(procedures) + '</p>'
            + (appt.notes ? '<p class="text-xs text-gray-400 italic">' + escapeHtml(appt.notes) + '</p>' : '')
            + '</div>'
            + '<div>' + statusBadge + '</div>'
            + '</div>'
            + '</div>';
    });
    container.innerHTML = html;
}

// ---------------------------------------------------------------------------
// Foster helpers
// ---------------------------------------------------------------------------
function getFosterForPet(petId) {
    return allFosters.find(function (f) {
        return f.pet_id === petId;
    }) || null;
}

// ---------------------------------------------------------------------------
// Render pet cards (batch appointment tab)
// ---------------------------------------------------------------------------
function renderPetCards() {
    var container = document.getElementById('pet-cards-container');
    container.innerHTML = '';

    if (allPets.length === 0) {
        container.innerHTML = '<p class="text-gray-400 text-center py-6 text-sm">No foster pets found in the database.</p>';
        return;
    }

    // Sort by urgency for batch tab too
    var sorted = allPets.slice().sort(function (a, b) {
        var order = { overdue: 0, due_soon: 1, current: 2 };
        return (order[getPetUrgency(a)] || 2) - (order[getPetUrgency(b)] || 2);
    });

    sorted.forEach(function (pet) {
        var card = createPetCard(pet);
        container.appendChild(card);
    });
}

function createPetCard(pet) {
    var card = document.createElement('div');
    var urgency = getPetUrgency(pet);
    var borderColor = urgency === 'overdue' ? 'border-red-300 bg-red-50' : urgency === 'due_soon' ? 'border-yellow-300 bg-yellow-50' : 'border-gray-200 bg-white';
    card.className = 'border-2 rounded-lg p-4 hover:shadow-md transition-shadow ' + borderColor;
    card.id = 'pet-card-' + pet.pet_id;

    var neededProcedures = getNeededProcedures(pet);
    var isSelected = selectedPetsData.some(function (p) { return p.pet.pet_id === pet.pet_id; });
    var foster = getFosterForPet(pet.pet_id);

    var urgencyLabel = urgency === 'overdue'
        ? '<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-red-200 text-red-800">OVERDUE</span>'
        : urgency === 'due_soon'
        ? '<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-yellow-200 text-yellow-800">DUE SOON</span>'
        : '<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">Up to Date</span>';

    card.innerHTML = '<div class="flex items-start justify-between mb-2">'
        + '<div class="flex items-center space-x-3">'
        + '<input type="checkbox" id="pet-select-' + pet.pet_id + '" class="w-5 h-5 text-blue-500 rounded focus:ring-2 focus:ring-blue-500 mt-0.5" ' + (isSelected ? 'checked' : '') + ' onchange="togglePetSelection(\'' + pet.pet_id + '\')">'
        + '<div>'
        + '<h3 class="text-sm font-bold text-gray-800">' + escapeHtml(pet.name) + '</h3>'
        + '<p class="text-xs text-gray-500">' + escapeHtml(pet.breed) + ' &middot; ' + escapeHtml(pet.species) + ' &middot; ' + escapeHtml(pet.sex) + '</p>'
        + (foster ? '<p class="text-xs text-blue-600">Foster: ' + escapeHtml(foster.name || foster.foster_name || '') + (foster.phone || foster.foster_phone ? ' &middot; ' + escapeHtml(foster.phone || foster.foster_phone) : '') + '</p>' : '')
        + '</div>'
        + '</div>'
        + '<div class="flex items-center space-x-2">'
        + urgencyLabel
        + '</div>'
        + '</div>'
        + '<div class="mb-2">'
        + '<p class="text-xs font-medium text-gray-600 mb-1">Procedures:</p>'
        + '<div id="procedures-' + pet.pet_id + '" class="grid grid-cols-2 gap-1">'
        + renderProcedureCheckboxes(pet)
        + '</div>'
        + '</div>'
        + '<div class="mb-2">'
        + '<textarea id="notes-' + pet.pet_id + '" rows="1" class="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" placeholder="Notes for this pet..."></textarea>'
        + '</div>'
        + '<div class="flex gap-1">'
        + '<button onclick="selectAllProcedures(\'' + pet.pet_id + '\')" class="flex-1 px-2 py-1 bg-blue-50 text-blue-700 rounded hover:bg-blue-100 text-xs transition">Select All</button>'
        + '<button onclick="deselectAllProcedures(\'' + pet.pet_id + '\')" class="flex-1 px-2 py-1 bg-gray-50 text-gray-600 rounded hover:bg-gray-100 text-xs transition">Deselect All</button>'
        + '</div>';

    return card;
}

function renderProcedureCheckboxes(pet) {
    var allProcedures = getProceduresList(pet.species, pet.sex);
    var neededProcedures = getNeededProcedures(pet);

    return allProcedures.map(function (procedure) {
        var isNeeded = neededProcedures.indexOf(procedure) !== -1;
        var status = getProcedureStatus(pet, procedure);
        var bgClass = isNeeded
            ? (status && status.type === 'overdue' ? 'bg-red-50' : 'bg-yellow-50')
            : '';

        return '<label class="flex items-start space-x-1.5 text-xs p-1.5 rounded hover:bg-gray-50 cursor-pointer ' + bgClass + '">'
            + '<input type="checkbox" class="procedure-checkbox mt-0.5" data-pet-id="' + pet.pet_id + '" data-procedure="' + procedure + '" ' + (isNeeded ? 'checked' : '') + ' onchange="updatePetSelection(\'' + pet.pet_id + '\')">'
            + '<span class="flex-1 leading-tight">'
            + escapeHtml(procedure)
            + (status ? '<br><span class="' + status.color + ' text-[10px]">' + escapeHtml(status.text) + '</span>' : '')
            + '</span>'
            + '</label>';
    }).join('');
}

// ---------------------------------------------------------------------------
// Procedure status logic
// ---------------------------------------------------------------------------
function getNeededProcedures(pet) {
    var needed = ['Exam'];
    var allProcedures = getProceduresList(pet.species, pet.sex);

    allProcedures.forEach(function (procedure) {
        var status = getProcedureStatus(pet, procedure);
        if (status && (status.type === 'overdue' || status.type === 'due_soon' || status.type === 'needed')) {
            if (needed.indexOf(procedure) === -1) needed.push(procedure);
        }
    });

    return needed;
}

function getProcedureStatus(pet, procedure) {
    var vaccineTypes = {
        'Rabies \u2013 1 Year': 'Rabies',
        'DAPP': 'DAPP',
        'Lepto': 'Lepto',
        'FVRCP': 'FVRCP'
    };

    if (vaccineTypes[procedure]) {
        var vaccine = pet.vaccines.find(function (v) { return v.vaccine_type === vaccineTypes[procedure]; });

        if (!vaccine) return { type: 'needed', text: 'Not administered', color: 'text-red-600' };

        if (vaccine.booster_required && vaccine.booster_due) {
            var boosterDue = new Date(vaccine.booster_due);
            var today = new Date();
            var daysUntilBooster = Math.floor((boosterDue - today) / 86400000);
            if (daysUntilBooster < 0) return { type: 'overdue', text: 'Booster overdue by ' + Math.abs(daysUntilBooster) + ' days', color: 'text-red-600' };
            if (daysUntilBooster <= 7) return { type: 'due_soon', text: 'Booster due in ' + daysUntilBooster + ' days', color: 'text-yellow-600' };
        }

        var expiration = new Date(vaccine.expiration_date);
        var today2 = new Date();
        var daysUntilExp = Math.floor((expiration - today2) / 86400000);
        if (daysUntilExp < 0) return { type: 'overdue', text: 'Expired ' + Math.abs(daysUntilExp) + ' days ago', color: 'text-red-600' };
        if (daysUntilExp <= 30) return { type: 'due_soon', text: 'Expires in ' + daysUntilExp + ' days', color: 'text-yellow-600' };
        return { type: 'current', text: 'Current until ' + expiration.toLocaleDateString(), color: 'text-green-600' };
    }

    if (procedure === 'Microchip') {
        if (pet.microchip_number) return { type: 'done', text: 'Chip: ' + pet.microchip_number, color: 'text-green-600' };
        return { type: 'needed', text: 'Needs microchip', color: 'text-yellow-600' };
    }

    if (procedure === 'Heartworm Test') {
        var lastTest = pet.vaccines.find(function (v) { return v.vaccine_type === 'Heartworm Test'; });
        if (!lastTest) return { type: 'needed', text: 'Never tested', color: 'text-yellow-600' };
        var testDate = new Date(lastTest.date_given);
        var daysSince = Math.floor((new Date() - testDate) / 86400000);
        if (daysSince > 365) return { type: 'overdue', text: 'Annual test overdue', color: 'text-red-600' };
    }

    return null;
}

// ---------------------------------------------------------------------------
// Pet selection (batch tab)
// ---------------------------------------------------------------------------
function togglePetSelection(petId) {
    var checkbox = document.getElementById('pet-select-' + petId);
    if (checkbox.checked) {
        updatePetSelection(petId);
    } else {
        selectedPetsData = selectedPetsData.filter(function (p) { return p.pet.pet_id !== petId; });
        updateSummary();
    }
}

function updatePetSelection(petId) {
    var pet = allPets.find(function (p) { return p.pet_id === petId; });
    var petCheckbox = document.getElementById('pet-select-' + petId);
    if (!petCheckbox || !petCheckbox.checked) return;

    var checkboxes = document.querySelectorAll('input[data-pet-id="' + petId + '"].procedure-checkbox:checked');
    var procedures = Array.from(checkboxes).map(function (cb) { return cb.dataset.procedure; });
    var notesEl = document.getElementById('notes-' + petId);
    var notes = notesEl ? notesEl.value : '';

    var existingIndex = selectedPetsData.findIndex(function (p) { return p.pet.pet_id === petId; });
    var petData = { pet: pet, procedures: procedures, notes: notes };
    if (existingIndex >= 0) selectedPetsData[existingIndex] = petData;
    else selectedPetsData.push(petData);

    updateSummary();
}

function selectAllProcedures(petId) {
    document.querySelectorAll('input[data-pet-id="' + petId + '"].procedure-checkbox').forEach(function (cb) { cb.checked = true; });
    updatePetSelection(petId);
}

function deselectAllProcedures(petId) {
    document.querySelectorAll('input[data-pet-id="' + petId + '"].procedure-checkbox').forEach(function (cb) { cb.checked = false; });
    updatePetSelection(petId);
}

function selectAllPets() {
    allPets.forEach(function (pet) {
        var checkbox = document.getElementById('pet-select-' + pet.pet_id);
        if (checkbox) {
            checkbox.checked = true;
            selectAllProcedures(pet.pet_id);
        }
    });
}

function deselectAllPets() {
    allPets.forEach(function (pet) {
        var checkbox = document.getElementById('pet-select-' + pet.pet_id);
        if (checkbox) {
            checkbox.checked = false;
            deselectAllProcedures(pet.pet_id);
        }
    });
    selectedPetsData = [];
    updateSummary();
}

function selectOverduePets() {
    deselectAllPets();
    allPets.forEach(function (pet) {
        if (getPetUrgency(pet) === 'overdue') {
            var checkbox = document.getElementById('pet-select-' + pet.pet_id);
            if (checkbox) {
                checkbox.checked = true;
                selectAllProcedures(pet.pet_id);
            }
        }
    });
    showToast('Selected all pets with overdue items', 'info');
}

// ---------------------------------------------------------------------------
// Summary (batch review)
// ---------------------------------------------------------------------------
function updateSummary() {
    var selectedCount = selectedPetsData.length;
    var totalProcedures = selectedPetsData.reduce(function (sum, p) { return sum + p.procedures.length; }, 0);

    document.getElementById('selected-pets').textContent = selectedCount;
    document.getElementById('total-procedures').textContent = totalProcedures;
    document.getElementById('review-pets').textContent = selectedCount;
    document.getElementById('review-procedures').textContent = totalProcedures;
    document.getElementById('review-forms').textContent = selectedCount;

    var reviewList = document.getElementById('review-list');
    if (selectedCount === 0) {
        reviewList.innerHTML = '<p class="text-gray-400 text-center py-3">No pets selected yet</p>';
    } else {
        reviewList.innerHTML = selectedPetsData.map(function (data, index) {
            return '<div class="flex items-center justify-between p-2 bg-gray-50 rounded mb-1.5">'
                + '<div>'
                + '<span class="font-medium text-sm">' + (index + 1) + '. ' + escapeHtml(data.pet.name) + '</span>'
                + '<span class="text-xs text-gray-500 ml-2">(' + data.procedures.length + ' procedures)</span>'
                + '</div>'
                + '<button onclick="removePetFromBatch(\'' + data.pet.pet_id + '\')" class="text-red-500 hover:text-red-700 text-xs">Remove</button>'
                + '</div>';
        }).join('');
    }

    var processButton = document.getElementById('process-button');
    var facility = document.getElementById('facility-select').value;
    var date = document.getElementById('appointment-date').value;
    processButton.disabled = !(selectedCount > 0 && facility && date);
}

function removePetFromBatch(petId) {
    var checkbox = document.getElementById('pet-select-' + petId);
    if (checkbox) checkbox.checked = false;
    selectedPetsData = selectedPetsData.filter(function (p) { return p.pet.pet_id !== petId; });
    deselectAllProcedures(petId);
    updateSummary();
}

// ---------------------------------------------------------------------------
// Reset
// ---------------------------------------------------------------------------
function resetForm() {
    deselectAllPets();
    document.getElementById('facility-select').value = '';
    document.getElementById('appointment-date').valueAsDate = new Date();
    allPets.forEach(function (pet) {
        var notesField = document.getElementById('notes-' + pet.pet_id);
        if (notesField) notesField.value = '';
    });
}

// ---------------------------------------------------------------------------
// Event listeners
// ---------------------------------------------------------------------------
function setupEventListeners() {
    document.getElementById('facility-select').addEventListener('change', updateSummary);
    document.getElementById('appointment-date').addEventListener('change', updateSummary);
}

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------
function escapeHtml(text) {
    if (!text) return '';
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(text));
    return div.innerHTML;
}

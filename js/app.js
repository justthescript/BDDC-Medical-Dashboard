// app.js - Main Application Logic

// Global state
let allPets = [];
let allFacilities = [];
let selectedPetsData = [];

// Initialize app
document.addEventListener('DOMContentLoaded', async function() {
    // Set today's date as default
    document.getElementById('appointment-date').valueAsDate = new Date();

    // Check if Supabase is configured
    if (!isSupabaseConfigured()) {
        showConfigWarning();
        setupEventListeners();
        return;
    }

    // Load data
    await loadFacilities();
    await loadPets();

    // Set up event listeners
    setupEventListeners();
});

// Check if Supabase credentials have been set
function isSupabaseConfigured() {
    return CONFIG.SUPABASE_URL &&
           CONFIG.SUPABASE_KEY &&
           CONFIG.SUPABASE_URL !== 'YOUR_SUPABASE_URL_HERE' &&
           CONFIG.SUPABASE_KEY !== 'YOUR_SUPABASE_ANON_KEY_HERE';
}

// Show configuration warning in the UI
function showConfigWarning() {
    const container = document.getElementById('pet-cards-container');
    container.innerHTML = `
        <div class="bg-yellow-50 border-2 border-yellow-300 rounded-lg p-6 text-center">
            <p class="text-xl font-bold text-yellow-800 mb-2">Supabase Not Configured</p>
            <p class="text-yellow-700 mb-4">
                The database credentials have not been set. Open <code class="bg-yellow-100 px-2 py-1 rounded">index.html</code>
                and replace the placeholder values in the <code class="bg-yellow-100 px-2 py-1 rounded">CONFIG</code> object with your
                Supabase project URL and anon key.
            </p>
            <p class="text-sm text-yellow-600">
                Find these values in your Supabase dashboard under <strong>Settings &rarr; API</strong>.
            </p>
        </div>
    `;

    const facilitySelect = document.getElementById('facility-select');
    facilitySelect.innerHTML = '<option value="">-- Configure Supabase first --</option>';
}

// Load facilities
async function loadFacilities() {
    try {
        allFacilities = await fetchFacilities();
        populateFacilityDropdown();
    } catch (error) {
        console.error('Error loading facilities:', error);
        const select = document.getElementById('facility-select');
        select.innerHTML = '<option value="">-- Failed to load facilities --</option>';

        const container = document.getElementById('pet-cards-container');
        const existing = container.querySelector('.facility-error');
        if (!existing) {
            const errorDiv = document.createElement('div');
            errorDiv.className = 'facility-error bg-red-50 border border-red-300 rounded-lg p-4 mb-4';
            errorDiv.innerHTML = `
                <p class="font-semibold text-red-800">Failed to load facilities</p>
                <p class="text-sm text-red-700 mt-1">${error.message || 'Check that your Supabase credentials are correct and the <strong>facilities</strong> table exists with an <strong>active</strong> column.'}</p>
            `;
            container.prepend(errorDiv);
        }
    }
}

// Populate facility dropdown
function populateFacilityDropdown() {
    const select = document.getElementById('facility-select');
    select.innerHTML = '<option value="">-- Select Facility --</option>';
    
    allFacilities.forEach(facility => {
        const option = document.createElement('option');
        option.value = facility.facility_id;
        option.textContent = `${facility.name} (${facility.abbreviation})`;
        select.appendChild(option);
    });
}

// Load pets
async function loadPets() {
    try {
        allPets = await fetchPets();
        
        // Update summary
        document.getElementById('total-pets').textContent = allPets.length;
        
        // Load vaccines for each pet
        for (const pet of allPets) {
            pet.vaccines = await fetchPetVaccines(pet.pet_id);
        }
        
        // Render pet cards
        renderPetCards();
        updateOverdueCount();
    } catch (error) {
        console.error('Error loading pets:', error);
        const container = document.getElementById('pet-cards-container');
        container.innerHTML = `
            <div class="bg-red-50 border border-red-300 rounded-lg p-4 text-center">
                <p class="font-semibold text-red-800">Failed to load pets</p>
                <p class="text-sm text-red-700 mt-1">${error.message || 'Check your database connection and try refreshing.'}</p>
            </div>
        `;
    }
}

// Render pet cards
function renderPetCards() {
    const container = document.getElementById('pet-cards-container');
    container.innerHTML = '';
    
    if (allPets.length === 0) {
        container.innerHTML = '<p class="text-gray-500 text-center py-8">No foster pets found.</p>';
        return;
    }
    
    allPets.forEach(pet => {
        const card = createPetCard(pet);
        container.appendChild(card);
    });
}

// Create individual pet card
function createPetCard(pet) {
    const card = document.createElement('div');
    card.className = 'bg-white border-2 border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors';
    card.id = `pet-card-${pet.pet_id}`;
    
    const neededProcedures = getNeededProcedures(pet);
    const isSelected = selectedPetsData.some(p => p.pet.pet_id === pet.pet_id);
    
    card.innerHTML = `
        <div class="flex items-start justify-between mb-3">
            <div class="flex items-center space-x-3">
                <input 
                    type="checkbox" 
                    id="pet-select-${pet.pet_id}"
                    class="w-5 h-5 text-blue-500 rounded focus:ring-2 focus:ring-blue-500"
                    ${isSelected ? 'checked' : ''}
                    onchange="togglePetSelection('${pet.pet_id}')"
                >
                <div>
                    <h3 class="text-lg font-bold text-gray-800">${pet.name}</h3>
                    <p class="text-sm text-gray-600">${pet.breed} • ${pet.species} • ${pet.sex}</p>
                    <p class="text-xs text-gray-500">
                        DOB: ${new Date(pet.date_of_birth).toLocaleDateString()} • 
                        Weight: ${pet.weight} lbs
                        ${pet.microchip_number ? ` • Chip: ${pet.microchip_number}` : ''}
                    </p>
                </div>
            </div>
            <span class="px-3 py-1 rounded-full text-xs font-semibold ${neededProcedures.length > 0 ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}">
                ${neededProcedures.length} procedures
            </span>
        </div>
        
        <div class="mb-3">
            <p class="text-sm font-semibold text-gray-700 mb-2">Procedures Needed:</p>
            <div id="procedures-${pet.pet_id}" class="grid grid-cols-2 gap-2">
                ${renderProcedureCheckboxes(pet)}
            </div>
        </div>
        
        <div class="mb-3">
            <label class="text-xs font-semibold text-gray-600 block mb-1">
                Additional Notes (optional):
            </label>
            <textarea 
                id="notes-${pet.pet_id}"
                rows="2"
                class="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Any special instructions for this pet..."
            ></textarea>
        </div>
        
        <div class="flex space-x-2">
            <button 
                onclick="selectAllProcedures('${pet.pet_id}')"
                class="flex-1 px-3 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200 text-sm"
            >
                Select All Needed
            </button>
            <button 
                onclick="deselectAllProcedures('${pet.pet_id}')"
                class="flex-1 px-3 py-1 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 text-sm"
            >
                Deselect All
            </button>
        </div>
    `;
    
    return card;
}

// Render procedure checkboxes
function renderProcedureCheckboxes(pet) {
    const allProcedures = getProceduresList(pet.species, pet.sex);
    const neededProcedures = getNeededProcedures(pet);
    
    return allProcedures.map(procedure => {
        const isNeeded = neededProcedures.includes(procedure);
        const status = getProcedureStatus(pet, procedure);
        
        return `
            <label class="flex items-start space-x-2 text-sm p-2 rounded hover:bg-gray-50 cursor-pointer ${isNeeded ? 'bg-yellow-50' : ''}">
                <input 
                    type="checkbox" 
                    class="procedure-checkbox mt-1"
                    data-pet-id="${pet.pet_id}"
                    data-procedure="${procedure}"
                    ${isNeeded ? 'checked' : ''}
                    onchange="updatePetSelection('${pet.pet_id}')"
                >
                <span class="flex-1">
                    ${procedure}
                    ${status ? `<br><span class="text-xs ${status.color}">${status.text}</span>` : ''}
                </span>
            </label>
        `;
    }).join('');
}

// Get needed procedures for a pet
function getNeededProcedures(pet) {
    const needed = ['Exam']; // Always include exam
    const allProcedures = getProceduresList(pet.species, pet.sex);
    
    allProcedures.forEach(procedure => {
        const status = getProcedureStatus(pet, procedure);
        if (status && (status.type === 'overdue' || status.type === 'due_soon' || status.type === 'needed')) {
            if (!needed.includes(procedure)) {
                needed.push(procedure);
            }
        }
    });
    
    return needed;
}

// Get procedure status
function getProcedureStatus(pet, procedure) {
    // Check if it's a vaccine
    const vaccineTypes = {
        'Rabies – 1 Year': 'Rabies',
        'DAPP': 'DAPP',
        'Lepto': 'Lepto',
        'FVRCP': 'FVRCP'
    };
    
    if (vaccineTypes[procedure]) {
        const vaccine = pet.vaccines.find(v => v.vaccine_type === vaccineTypes[procedure]);
        
        if (!vaccine) {
            return { type: 'needed', text: 'Not administered', color: 'text-red-600' };
        }
        
        // Check if booster is due
        if (vaccine.booster_required && vaccine.booster_due) {
            const boosterDue = new Date(vaccine.booster_due);
            const today = new Date();
            const daysUntilBooster = Math.floor((boosterDue - today) / (1000 * 60 * 60 * 24));
            
            if (daysUntilBooster < 0) {
                return { type: 'overdue', text: `Booster overdue by ${Math.abs(daysUntilBooster)} days`, color: 'text-red-600' };
            } else if (daysUntilBooster <= 7) {
                return { type: 'due_soon', text: `Booster due in ${daysUntilBooster} days`, color: 'text-yellow-600' };
            }
        }
        
        // Check expiration
        const expiration = new Date(vaccine.expiration_date);
        const today = new Date();
        const daysUntilExpiration = Math.floor((expiration - today) / (1000 * 60 * 60 * 24));
        
        if (daysUntilExpiration < 0) {
            return { type: 'overdue', text: `Expired ${Math.abs(daysUntilExpiration)} days ago`, color: 'text-red-600' };
        } else if (daysUntilExpiration <= 30) {
            return { type: 'due_soon', text: `Expires in ${daysUntilExpiration} days`, color: 'text-yellow-600' };
        } else {
            return { type: 'current', text: `Current until ${expiration.toLocaleDateString()}`, color: 'text-green-600' };
        }
    }
    
    // Check microchip
    if (procedure === 'Microchip') {
        if (pet.microchip_number) {
            return { type: 'done', text: `Has chip: ${pet.microchip_number}`, color: 'text-green-600' };
        } else {
            return { type: 'needed', text: 'Needs microchip', color: 'text-yellow-600' };
        }
    }
    
    // Heartworm test
    if (procedure === 'Heartworm Test') {
        const lastTest = pet.vaccines.find(v => v.vaccine_type === 'Heartworm Test');
        if (!lastTest) {
            return { type: 'needed', text: 'Never tested', color: 'text-yellow-600' };
        }
        
        const testDate = new Date(lastTest.date_given);
        const today = new Date();
        const daysSinceTest = Math.floor((today - testDate) / (1000 * 60 * 60 * 24));
        
        if (daysSinceTest > 365) {
            return { type: 'overdue', text: 'Annual test overdue', color: 'text-red-600' };
        }
    }
    
    return null;
}

// Toggle pet selection
function togglePetSelection(petId) {
    const checkbox = document.getElementById(`pet-select-${petId}`);
    
    if (checkbox.checked) {
        updatePetSelection(petId);
    } else {
        // Remove from selected
        selectedPetsData = selectedPetsData.filter(p => p.pet.pet_id !== petId);
        updateSummary();
    }
}

// Update pet selection with procedures
function updatePetSelection(petId) {
    const pet = allPets.find(p => p.pet_id === petId);
    const petCheckbox = document.getElementById(`pet-select-${petId}`);
    
    if (!petCheckbox.checked) {
        return;
    }
    
    // Get selected procedures
    const checkboxes = document.querySelectorAll(`input[data-pet-id="${petId}"].procedure-checkbox:checked`);
    const procedures = Array.from(checkboxes).map(cb => cb.dataset.procedure);
    
    // Get notes
    const notes = document.getElementById(`notes-${petId}`).value;
    
    // Update or add to selected
    const existingIndex = selectedPetsData.findIndex(p => p.pet.pet_id === petId);
    const petData = { pet, procedures, notes };
    
    if (existingIndex >= 0) {
        selectedPetsData[existingIndex] = petData;
    } else {
        selectedPetsData.push(petData);
    }
    
    updateSummary();
}

// Select all procedures for a pet
function selectAllProcedures(petId) {
    const checkboxes = document.querySelectorAll(`input[data-pet-id="${petId}"].procedure-checkbox`);
    checkboxes.forEach(cb => cb.checked = true);
    updatePetSelection(petId);
}

// Deselect all procedures for a pet
function deselectAllProcedures(petId) {
    const checkboxes = document.querySelectorAll(`input[data-pet-id="${petId}"].procedure-checkbox`);
    checkboxes.forEach(cb => cb.checked = false);
    updatePetSelection(petId);
}

// Select all pets
function selectAllPets() {
    allPets.forEach(pet => {
        const checkbox = document.getElementById(`pet-select-${pet.pet_id}`);
        checkbox.checked = true;
        selectAllProcedures(pet.pet_id);
    });
}

// Deselect all pets
function deselectAllPets() {
    allPets.forEach(pet => {
        const checkbox = document.getElementById(`pet-select-${pet.pet_id}`);
        checkbox.checked = false;
        deselectAllProcedures(pet.pet_id);
    });
    selectedPetsData = [];
    updateSummary();
}

// Update summary
function updateSummary() {
    const selectedCount = selectedPetsData.length;
    const totalProcedures = selectedPetsData.reduce((sum, p) => sum + p.procedures.length, 0);
    
    // Update header summary
    document.getElementById('selected-pets').textContent = selectedCount;
    document.getElementById('total-procedures').textContent = totalProcedures;
    
    // Update review section
    document.getElementById('review-pets').textContent = selectedCount;
    document.getElementById('review-procedures').textContent = totalProcedures;
    document.getElementById('review-forms').textContent = selectedCount;
    
    // Update review list
    const reviewList = document.getElementById('review-list');
    if (selectedCount === 0) {
        reviewList.innerHTML = '<p class="text-gray-500 text-center py-4">No pets selected</p>';
    } else {
        reviewList.innerHTML = selectedPetsData.map((data, index) => `
            <div class="flex items-center justify-between p-2 bg-gray-50 rounded mb-2">
                <div>
                    <span class="font-semibold">${index + 1}. ${data.pet.name}</span>
                    <span class="text-sm text-gray-600 ml-2">(${data.procedures.length} procedures)</span>
                </div>
                <button 
                    onclick="removePetFromBatch('${data.pet.pet_id}')"
                    class="text-red-500 hover:text-red-700 text-sm"
                >
                    Remove
                </button>
            </div>
        `).join('');
    }
    
    // Enable/disable process button
    const processButton = document.getElementById('process-button');
    const facility = document.getElementById('facility-select').value;
    const date = document.getElementById('appointment-date').value;
    
    processButton.disabled = !(selectedCount > 0 && facility && date);
}

// Remove pet from batch
function removePetFromBatch(petId) {
    const checkbox = document.getElementById(`pet-select-${petId}`);
    checkbox.checked = false;
    selectedPetsData = selectedPetsData.filter(p => p.pet.pet_id !== petId);
    deselectAllProcedures(petId);
    updateSummary();
}

// Update overdue count
function updateOverdueCount() {
    let overdueCount = 0;
    
    allPets.forEach(pet => {
        const needed = getNeededProcedures(pet);
        const overdue = needed.filter(proc => {
            const status = getProcedureStatus(pet, proc);
            return status && status.type === 'overdue';
        });
        overdueCount += overdue.length;
    });
    
    document.getElementById('overdue-count').textContent = overdueCount;
}

// Reset form
function resetForm() {
    deselectAllPets();
    document.getElementById('facility-select').value = '';
    document.getElementById('appointment-date').valueAsDate = new Date();
    
    // Clear all notes
    allPets.forEach(pet => {
        const notesField = document.getElementById(`notes-${pet.pet_id}`);
        if (notesField) notesField.value = '';
    });
}

// Setup event listeners
function setupEventListeners() {
    // Update summary when facility or date changes
    document.getElementById('facility-select').addEventListener('change', updateSummary);
    document.getElementById('appointment-date').addEventListener('change', updateSummary);
}

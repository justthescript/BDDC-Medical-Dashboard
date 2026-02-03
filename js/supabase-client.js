// supabase-client.js - Database operations

async function fetchPets() {
    try {
        const { data, error } = await supabaseClient
            .from('pets')
            .select('*')
            .in('status', ['foster', 'adoptable'])
            .order('name');

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error fetching pets:', error);
        throw error;
    }
}

async function fetchPetVaccines(petId) {
    try {
        const { data, error } = await supabaseClient
            .from('vaccines')
            .select('*')
            .eq('pet_id', petId)
            .order('date_given', { ascending: false });

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error fetching vaccines:', error);
        return [];
    }
}

async function fetchFacilities() {
    try {
        const { data, error } = await supabaseClient
            .from('facilities')
            .select('*')
            .eq('active', true)
            .order('name');

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Error fetching facilities:', error);
        throw error;
    }
}

async function fetchFosterContact(petId) {
    try {
        const { data, error } = await supabaseClient
            .from('fosters')
            .select('*')
            .eq('pet_id', petId)
            .limit(1)
            .maybeSingle();

        if (error) throw error;
        return data;
    } catch (error) {
        console.warn('Could not fetch foster contact for pet', petId, error);
        return null;
    }
}

async function fetchAllFosters() {
    try {
        const { data, error } = await supabaseClient
            .from('fosters')
            .select('*');

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.warn('Fosters table may not exist:', error);
        return [];
    }
}

async function fetchAppointments() {
    try {
        const { data, error } = await supabaseClient
            .from('batch_appointments')
            .select('*')
            .gte('appointment_date', new Date().toISOString().split('T')[0])
            .order('appointment_date', { ascending: true });

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.warn('Could not fetch appointments:', error);
        return [];
    }
}

async function fetchAllAppointments() {
    try {
        const { data, error } = await supabaseClient
            .from('batch_appointments')
            .select('*')
            .order('appointment_date', { ascending: false })
            .limit(50);

        if (error) throw error;
        return data || [];
    } catch (error) {
        console.warn('Could not fetch appointments:', error);
        return [];
    }
}

async function saveBatchAppointment(appointmentData) {
    try {
        const { data, error} = await supabaseClient
            .from('batch_appointments')
            .insert(appointmentData);

        if (error) throw error;
        return data;
    } catch (error) {
        console.error('Error saving appointment:', error);
        throw error;
    }
}

function getProceduresList(species, sex) {
    if (species === 'dog') {
        return [
            'Exam',
            'Rabies \u2013 1 Year',
            'DAPP',
            'Lepto',
            'Fecal Antigen Test',
            'Heartworm Test',
            'Microchip',
            sex === 'Male' ? 'Neuter' : 'Spay',
            'Nexgard (flea/tick)',
            'Heartgard'
        ];
    } else {
        return [
            'Exam',
            'Rabies \u2013 1 Year',
            'FVRCP',
            'FELV/FIV/HW Test',
            'Fecal Antigen Test',
            'Microchip',
            sex === 'Male' ? 'Neuter' : 'Spay',
            'Nexgard (flea/tick)'
        ];
    }
}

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
            'Rabies – 1 Year',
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
            'Rabies – 1 Year',
            'FVRCP',
            'FELV/FIV/HW Test',
            'Fecal Antigen Test',
            'Microchip',
            sex === 'Male' ? 'Neuter' : 'Spay',
            'Nexgard (flea/tick)'
        ];
    }
}

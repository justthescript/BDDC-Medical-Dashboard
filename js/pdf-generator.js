// pdf-generator.js - PDF Generation for Batch Medical Forms

function generatePDF(petData, facilityName, appointmentDate) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    const pet = petData.pet;
    const procedures = petData.procedures;
    const notes = petData.notes;

    // Header
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text(CONFIG.ORGANIZATION_NAME, 105, 20, { align: 'center' });

    doc.setFontSize(14);
    doc.text('Veterinary Appointment Form', 105, 30, { align: 'center' });

    doc.setDrawColor(59, 130, 246);
    doc.setLineWidth(0.5);
    doc.line(20, 35, 190, 35);

    // Appointment Info
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Appointment Details', 20, 45);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Facility: ${facilityName}`, 20, 53);
    doc.text(`Date: ${new Date(appointmentDate).toLocaleDateString()}`, 20, 60);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 120, 53);

    // Pet Info
    doc.setDrawColor(200, 200, 200);
    doc.line(20, 66, 190, 66);

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Pet Information', 20, 75);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);

    const petInfoY = 83;
    doc.text(`Name: ${pet.name}`, 20, petInfoY);
    doc.text(`Species: ${pet.species}`, 120, petInfoY);
    doc.text(`Breed: ${pet.breed}`, 20, petInfoY + 7);
    doc.text(`Sex: ${pet.sex}`, 120, petInfoY + 7);
    doc.text(`DOB: ${new Date(pet.date_of_birth).toLocaleDateString()}`, 20, petInfoY + 14);
    doc.text(`Weight: ${pet.weight} lbs`, 120, petInfoY + 14);

    if (pet.microchip_number) {
        doc.text(`Microchip: ${pet.microchip_number}`, 20, petInfoY + 21);
    }

    // Procedures
    let procY = petInfoY + 35;
    doc.line(20, procY - 5, 190, procY - 5);

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Requested Procedures', 20, procY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);

    procY += 10;
    procedures.forEach((procedure, index) => {
        doc.rect(20, procY - 3.5, 4, 4);
        doc.text(`${procedure}`, 28, procY);
        procY += 8;

        if (procY > 260) {
            doc.addPage();
            procY = 20;
        }
    });

    // Notes
    if (notes) {
        procY += 5;
        doc.line(20, procY, 190, procY);
        procY += 10;
        doc.setFont('helvetica', 'bold');
        doc.text('Additional Notes:', 20, procY);
        doc.setFont('helvetica', 'normal');
        procY += 8;

        const splitNotes = doc.splitTextToSize(notes, 170);
        doc.text(splitNotes, 20, procY);
        procY += splitNotes.length * 6;
    }

    // Signature area
    procY += 15;
    if (procY > 240) {
        doc.addPage();
        procY = 20;
    }

    doc.line(20, procY, 190, procY);
    procY += 10;
    doc.setFont('helvetica', 'bold');
    doc.text('Veterinarian Signature:', 20, procY);
    doc.line(70, procY, 140, procY);
    procY += 10;
    doc.text('Date:', 20, procY);
    doc.line(35, procY, 80, procY);

    // Footer
    doc.setFontSize(8);
    doc.setFont('helvetica', 'italic');
    doc.text(`${CONFIG.ORGANIZATION_NAME} - ${CONFIG.ORGANIZATION_EMAIL}`, 105, 285, { align: 'center' });

    return doc;
}

function generateAllPDFs(selectedPetsData, facilityName, appointmentDate) {
    const pdfs = [];

    selectedPetsData.forEach(petData => {
        const doc = generatePDF(petData, facilityName, appointmentDate);
        const fileName = `${petData.pet.name.replace(/\s+/g, '_')}_medical_form_${appointmentDate}.pdf`;
        pdfs.push({ doc, fileName, petName: petData.pet.name });
    });

    return pdfs;
}

function downloadPDF(doc, fileName) {
    doc.save(fileName);
}

function generateCombinedPDF(selectedPetsData, facilityName, appointmentDate) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    selectedPetsData.forEach((petData, index) => {
        if (index > 0) {
            doc.addPage();
        }

        const pet = petData.pet;
        const procedures = petData.procedures;
        const notes = petData.notes;

        // Header
        doc.setFontSize(18);
        doc.setFont('helvetica', 'bold');
        doc.text(CONFIG.ORGANIZATION_NAME, 105, 20, { align: 'center' });

        doc.setFontSize(14);
        doc.text('Veterinary Appointment Form', 105, 30, { align: 'center' });

        doc.setDrawColor(59, 130, 246);
        doc.setLineWidth(0.5);
        doc.line(20, 35, 190, 35);

        // Appointment Info
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Facility: ${facilityName}  |  Date: ${new Date(appointmentDate).toLocaleDateString()}  |  Pet ${index + 1} of ${selectedPetsData.length}`, 105, 42, { align: 'center' });

        // Pet Info
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text(`${pet.name}`, 20, 55);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.text(`${pet.breed} | ${pet.species} | ${pet.sex} | DOB: ${new Date(pet.date_of_birth).toLocaleDateString()} | ${pet.weight} lbs`, 20, 62);

        if (pet.microchip_number) {
            doc.text(`Microchip: ${pet.microchip_number}`, 20, 69);
        }

        // Procedures
        let procY = pet.microchip_number ? 80 : 75;
        doc.setFont('helvetica', 'bold');
        doc.text('Procedures:', 20, procY);
        doc.setFont('helvetica', 'normal');
        procY += 8;

        procedures.forEach(procedure => {
            doc.rect(20, procY - 3.5, 4, 4);
            doc.text(procedure, 28, procY);
            procY += 7;
        });

        // Notes
        if (notes) {
            procY += 5;
            doc.setFont('helvetica', 'bold');
            doc.text('Notes:', 20, procY);
            doc.setFont('helvetica', 'normal');
            procY += 7;
            const splitNotes = doc.splitTextToSize(notes, 170);
            doc.text(splitNotes, 20, procY);
        }

        // Footer
        doc.setFontSize(8);
        doc.setFont('helvetica', 'italic');
        doc.text(`${CONFIG.ORGANIZATION_NAME} - ${CONFIG.ORGANIZATION_EMAIL}`, 105, 285, { align: 'center' });
    });

    return doc;
}

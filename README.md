# Big Dogs Don't Cry - Batch Medical Appointment System
## GitHub Pages Deployment Guide

---

## 🎯 What This System Does

Medical coordinators can:
1. **Select multiple foster pets** from a master list
2. **Check vaccines/procedures needed** for each pet (auto-suggested based on vaccine records)
3. **Choose a veterinary facility** from a dropdown
4. **Generate all Permission to Treat forms** as PDFs in one batch
5. **Send a single email** to the facility with:
   - List of all pets
   - All Permission to Treat forms attached
   - Appointment details

**All in under 2 minutes!** ⚡

---

## 📁 File Structure

```
bddc-batch-medical/
├── index.html              # Main application (works standalone!)
├── js/
│   ├── supabase-client.js  # Database operations
│   ├── pdf-generator.js    # PDF generation
│   ├── batch-processor.js  # Batch processing logic
│   └── app.js              # Main app logic
├── css/                    # (Optional) Custom styles
├── assets/                 # (Optional) Logo images
└── README.md               # This file
```

---

## 🚀 Quick Start (5 Steps)

### Step 1: Set Up Database (Supabase)

1. Go to https://supabase.com and create a free account
2. Create a new project (save the password!)
3. Go to SQL Editor and run this:

```sql
-- Pets table
CREATE TABLE pets (
  pet_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  species VARCHAR(10) CHECK (species IN ('dog', 'cat')),
  breed VARCHAR(255),
  sex VARCHAR(10) CHECK (sex IN ('Male', 'Female')),
  date_of_birth DATE,
  weight DECIMAL(6,2),
  microchip_number VARCHAR(50),
  status VARCHAR(20) DEFAULT 'foster',
  created_at TIMESTAMP DEFAULT NOW()
);

-- Vaccines table
CREATE TABLE vaccines (
  vaccine_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pet_id UUID REFERENCES pets(pet_id) ON DELETE CASCADE,
  vaccine_type VARCHAR(100) NOT NULL,
  date_given DATE NOT NULL,
  expiration_date DATE NOT NULL,
  booster_required BOOLEAN DEFAULT FALSE,
  booster_due DATE,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Facilities table
CREATE TABLE facilities (
  facility_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  abbreviation VARCHAR(20),
  address TEXT,
  phone VARCHAR(20),
  email VARCHAR(255),
  active BOOLEAN DEFAULT TRUE
);

-- Batch appointments tracking
CREATE TABLE batch_appointments (
  batch_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  facility_id UUID REFERENCES facilities(facility_id),
  appointment_date DATE NOT NULL,
  pet_ids UUID[],
  total_procedures INTEGER,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Insert sample facilities
INSERT INTO facilities (name, abbreviation, address, phone, email) VALUES
('Merrillville Animal Hospital', 'MAH', '123 Main St, Merrillville, IN', '(219) 555-1234', 'mah@example.com'),
('Coyne Veterinary Center', 'Coyne', '456 Oak Ave, Munster, IN', '(219) 555-5678', 'coyne@example.com'),
('Lake Station Animal Hospital', 'LSAH', '789 Lake St, Lake Station, IN', '(219) 555-9012', 'lsah@example.com');
```

4. Go to Settings → API and copy:
   - Project URL
   - `anon` `public` key

### Step 2: Set Up Email Service (Cloudflare Worker)

1. Sign up at https://workers.cloudflare.com (free)
2. Create a new Worker
3. Paste this code:

```javascript
// Email sending worker
addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request))
})

async function handleRequest(request) {
  // Handle CORS
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      }
    });
  }
  
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }
  
  try {
    const data = await request.json();
    
    // Send via SendGrid
    const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer YOUR_SENDGRID_API_KEY`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        personalizations: [{
          to: [{ email: data.to }],
          subject: data.subject
        }],
        from: { 
          email: 'medical@bigdogsdontcry.org', 
          name: 'BDDC Medical Team' 
        },
        content: [{
          type: 'text/plain',
          value: data.body
        }],
        attachments: data.attachments
      })
    });
    
    return new Response(JSON.stringify({ success: true }), {
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }
}
```

4. Save and deploy
5. Copy the Worker URL (e.g., `https://send-email.yourname.workers.dev`)

### Step 3: Get SendGrid API Key

1. Sign up at https://sendgrid.com (free tier: 100 emails/day)
2. Go to Settings → API Keys
3. Create a new API key with "Mail Send" permissions
4. Copy the key and add it to your Cloudflare Worker

### Step 4: Configure the Application

Edit `index.html` and update the configuration:

```javascript
const CONFIG = {
    SUPABASE_URL: 'https://your-project.supabase.co',
    SUPABASE_KEY: 'your-anon-public-key',
    EMAIL_API_URL: 'https://send-email.yourname.workers.dev',
    ORGANIZATION_NAME: 'Big Dogs Don\'t Cry',
    ORGANIZATION_EMAIL: 'medical@bigdogsdontcry.org'
};
```

### Step 5: Deploy to GitHub Pages

```bash
# Create a new GitHub repository
git init
git add .
git commit -m "Initial commit - BDDC Batch Medical System"
git branch -M main
git remote add origin https://github.com/bigdogsdontcry/medical-tracker.git
git push -u origin main

# Enable GitHub Pages
# Go to: Settings → Pages → Source: main branch → Save
```

Your site will be live at: `https://bigdogsdontcry.github.io/medical-tracker`

---

## 📝 How to Use

### Adding Pets to the System

Add pets via Supabase dashboard or create an admin interface:

```sql
INSERT INTO pets (name, species, breed, sex, date_of_birth, weight, status) VALUES
('Max', 'dog', 'Golden Retriever', 'Male', '2023-01-15', 45.5, 'foster'),
('Bella', 'dog', 'Lab Mix', 'Female', '2022-06-20', 38.0, 'foster');
```

### Recording Vaccines

```sql
INSERT INTO vaccines (pet_id, vaccine_type, date_given, expiration_date, booster_required, booster_due) 
VALUES (
  'pet-uuid-here',
  'Rabies',
  '2024-01-15',
  '2025-01-15',
  false,
  NULL
);
```

### Creating a Batch Appointment

1. Open the web interface
2. Select facility from dropdown
3. Choose appointment date
4. Check boxes next to pets you want to include
5. For each pet, check the procedures needed (auto-suggested based on vaccine status)
6. Add optional notes for any pet
7. Click "Generate All Forms & Send Email"

**Done!** The system will:
- Generate individual Permission to Treat PDFs for each pet
- Compile them into one email
- Send to the facility
- Save the batch appointment record

---

## 🎨 Customization

### Add Your Logo

1. Save your logo as `assets/logo.png`
2. Update header in `index.html`:
```html
<img src="assets/logo.png" alt="BDDC Logo" class="h-12">
```

### Customize Procedures

Edit the `getProceduresList()` function in `js/supabase-client.js` to add/remove procedures.

### Change Colors

The system uses Tailwind CSS. Update colors in the HTML:
- Blue → Your brand color (e.g., `bg-blue-600` → `bg-purple-600`)

---

## 🔧 Troubleshooting

### "Loading pets..." never finishes
- Check browser console for errors
- Verify Supabase URL and Key in CONFIG
- Check Supabase table permissions (should allow anonymous read)

### Email not sending
- Verify Cloudflare Worker URL in CONFIG
- Check SendGrid API key in Worker
- Verify SendGrid sender email is verified
- Check Worker logs in Cloudflare dashboard

### PDFs not generating correctly
- Check browser console for jsPDF errors
- Verify pet data is complete (name, breed, etc.)
- Try with fewer pets first

### Database errors
- Verify all tables were created correctly
- Check that foreign keys match (pet_id, facility_id)
- Ensure UUIDs are valid

---

## 💰 Cost Breakdown

| Service | Free Tier | Our Usage | Cost |
|---------|-----------|-----------|------|
| GitHub Pages | Unlimited | Hosting | **$0** |
| Supabase | 500MB, 2GB bandwidth | Small database | **$0** |
| Cloudflare Workers | 100k requests/day | ~50/day | **$0** |
| SendGrid | 100 emails/day | ~5/day | **$0** |
| **Total** | | | **$0/month** |

---

## 📊 Example Workflow

**Scenario**: 5 foster dogs need appointments at Merrillville Animal Hospital

1. Medical Coordinator opens the app
2. Sees 5 dogs have procedures due (highlighted in yellow)
3. Selects "Merrillville Animal Hospital"
4. Chooses date: February 1, 2024
5. Checks boxes for all 5 dogs
6. Reviews auto-selected procedures:
   - Max: Exam, Rabies, DAPP booster, Heartworm test
   - Bella: Exam, Lepto booster, Nexgard
   - Charlie: Exam, DAPP, Microchip
   - Luna: Exam, Rabies, DAPP, Lepto
   - Duke: Exam, Neuter
7. Clicks "Generate All Forms & Send Email"
8. **30 seconds later**: Email sent to MAH with 5 PDFs attached!

**Time saved**: ~30 minutes of manual form filling! 🎉

---

## 🔒 Security Notes

- Supabase `anon` key is safe to expose (read-only access)
- Never commit SendGrid API key to GitHub
- Use Cloudflare Worker to keep API key secure
- Enable Row Level Security in Supabase for production

---

## 🆘 Support

Issues? Contact:
- Email: medical@bigdogsdontcry.org
- GitHub Issues: https://github.com/bigdogsdontcry/medical-tracker/issues

---

## 📄 License

MIT License - Free to use and modify

---

**Built with ❤️ for Big Dogs Don't Cry** 🐾

Saving foster pets, one batch appointment at a time!

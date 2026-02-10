import type { WeeklyUserData } from '../components/UserWeekCard';

// Mapping based on user context
const PCID_TO_USER: Record<string, { name: string; avatar: string }> = {
  "1": { name: "Marianne Pierre", avatar: "https://randomuser.me/api/portraits/women/68.jpg" },
  "2": { name: "Axel Chalon", avatar: "https://randomuser.me/api/portraits/men/32.jpg" },
  "3": { name: "Paul Whittlesea", avatar: "https://randomuser.me/api/portraits/men/44.jpg" },
  "4": { name: "Jeroen Veer", avatar: "https://randomuser.me/api/portraits/men/11.jpg" },
  "5": { name: "Juan Daza", avatar: "https://randomuser.me/api/portraits/men/55.jpg" },
  "6": { name: "Martijn Schreuder", avatar: "https://randomuser.me/api/portraits/men/76.jpg" },
  "7": { name: "Arjen Mulder", avatar: "https://randomuser.me/api/portraits/men/88.jpg" }
};

const ITEM_CODES = {
  HOURS: "F001-01",
  OVERTIME: "F017-02",
  DISTANCE: "FK12-01",
  ALLOWANCE_1: "FK13-01", // Dinner 15.00
  ALLOWANCE_2: "FK13-02", // Dinner 10.50
};

export const transformPayloadsToUsers = (payloads: any[]): WeeklyUserData[] => {
  const usersMap: Record<string, WeeklyUserData> = {};
  const daysOfWeek = ["zo", "ma", "di", "wo", "do", "vr", "za"]; // 0=Sunday, 1=Monday...

  payloads.forEach(entry => {
    const fields = entry.PtRealization?.Element?.Fields;
    if (!fields) return;

    const pcId = fields.PcId;
    const dateStr = fields.DaTi; // "2026-01-26"
    const itemCode = fields.ItCd;
    const quantity = fields.Qu;

    if (!PCID_TO_USER[pcId]) return; // Skip unknown users or handle as "Unknown"

    // Initialize user if not exists
    if (!usersMap[pcId]) {
      usersMap[pcId] = {
        id: pcId,
        name: PCID_TO_USER[pcId].name,
        avatar: PCID_TO_USER[pcId].avatar,
        days: {}
      };
      // Initialize all days
      ["ma", "di", "wo", "do", "vr", "za", "zo"].forEach(day => {
        usersMap[pcId].days[day] = { hours: "", overtime: "", distance: "", allowance: "" };
      });
    }

    // Determine Day of Week
    const date = new Date(dateStr);
    const dayIndex = date.getDay(); // 0 = Sunday
    const dayName = daysOfWeek[dayIndex];

    const dayData = usersMap[pcId].days[dayName];

    // precision rounding helper
    const fmt = (val: string) => parseFloat(val).toString();

    // Map Item Code to Field
    if (itemCode === ITEM_CODES.HOURS) {
      dayData.hours = fmt(quantity);
    } else if (itemCode === ITEM_CODES.OVERTIME) {
      dayData.overtime = fmt(quantity);
    } else if (itemCode === ITEM_CODES.DISTANCE) {
      dayData.distance = fmt(quantity);
    } else if (itemCode === ITEM_CODES.ALLOWANCE_1 || itemCode === ITEM_CODES.ALLOWANCE_2) {
      dayData.allowance = fmt(quantity); // Assuming Qu holds the value 15.0 or 10.5
    }
  });

  return Object.values(usersMap);
};

// Helper to get formatted date string (YYYY-MM-DD)
const getFormattedDate = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

// Helper to add days to a date
const addDays = (date: Date, days: number): Date => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

export const transformUsersToPayloads = (users: WeeklyUserData[], originalPayloads: any[]): any[] => {
  const daysOfWeek = ["zo", "ma", "di", "wo", "do", "vr", "za"];
  
  // 1. Determine Reference Monday
  // Find the first valid date in payloads and align to Monday
  let referenceMonday: Date | null = null;
  for (const p of originalPayloads) {
    if (p.PtRealization?.Element?.Fields?.DaTi) {
      const d = new Date(p.PtRealization.Element.Fields.DaTi);
      const day = d.getDay(); // 0=Sun, 1=Mon
      const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
      referenceMonday = new Date(d.setDate(diff));
      break;
    }
  }
  
  // Fallback if no data (shouldn't happen with valid seed data)
  if (!referenceMonday) {
    referenceMonday = new Date(); // Default to today?
    const day = referenceMonday.getDay();
    const diff = referenceMonday.getDate() - day + (day === 0 ? -6 : 1);
    referenceMonday.setDate(diff);
  }

  // 2. Build a quick lookup map and template cache
  // Key: `${PcId}-${DaTi}-${ItCd}` -> Entry
  const existingEntriesMap = new Map<string, any>();
  const userTemplates = new Map<string, any>(); // Store a valid entry per user to clone metadata from

  originalPayloads.forEach(p => {
    const f = p.PtRealization?.Element?.Fields;
    if (!f) return;
    const key = `${f.PcId}-${f.DaTi}-${f.ItCd}`;
    existingEntriesMap.set(key, p);
    
    // Save template for user if not exists (prefer F001-01 as it's most common)
    if (!userTemplates.has(f.PcId) || f.ItCd === ITEM_CODES.HOURS) {
      userTemplates.set(f.PcId, p);
    }
  });

  const finalPayloads: any[] = [];

  // 3. Process current state
  users.forEach(user => {
    Object.entries(user.days).forEach(([dayName, dayData]) => {
      const dayOffset = daysOfWeek.indexOf(dayName); // 0=Sun, 1=Mon...
      if (dayOffset === -1) return;

      // Calculate actual date for this day
      // Note: referenceMonday is Monday (index 1). 
      // dayName "ma" -> index 1 -> offset 0
      // dayName "zo" -> index 0 -> offset 6 (if ISO week) OR we stick to JS getDay() 
      // Let's use getDay logic: Sun=0, Mon=1. 
      // If RefMon is Jan 26 (Mon). 
      // "ma" (1) -> RefMon + 0
      // "di" (2) -> RefMon + 1
      // "zo" (0) -> RefMon + 6? No, typical week view is Mon-Sun
      
      // Let's map our specific day strings to days from Monday
      // "ma"=0, "di"=1 ... "zo"=6
      const daysFromMondayMap: Record<string, number> = {
        "ma": 0, "di": 1, "wo": 2, "do": 3, "vr": 4, "za": 5, "zo": 6
      };
      
      const daysToAdd = daysFromMondayMap[dayName];
      const targetDate = addDays(referenceMonday!, daysToAdd);
      const targetDateStr = getFormattedDate(targetDate);

      // Process each field type
      const fieldsToProcess = [
        { code: ITEM_CODES.HOURS, val: dayData.hours },
        { code: ITEM_CODES.OVERTIME, val: dayData.overtime },
        { code: ITEM_CODES.DISTANCE, val: dayData.distance },
        { code: ITEM_CODES.ALLOWANCE_1, val: dayData.allowance }, // Simplify: Use Allowance 1 for new entries
      ];

      fieldsToProcess.forEach(({ code, val }) => {
        const key = `${user.id}-${targetDateStr}-${code}`;
        const existing = existingEntriesMap.get(key);
        
        // Handling Allowance special case: In read we map both 1 and 2 to 'allowance'.
        // When writing back, if it exists we update it.
        // If it doesn't exist and we have a value, we create it.
        // For Allowance, if we have a value, we need to decide which code if creating new. 
        // Logic: Try finding Allowance 2 if Allowance 1 invalid? 
        // Simplified: Check for both allowance keys if code is Allowance 1
        let activeEntry = existing;
        if (code === ITEM_CODES.ALLOWANCE_1 && !existing) {
             const key2 = `${user.id}-${targetDateStr}-${ITEM_CODES.ALLOWANCE_2}`;
             activeEntry = existingEntriesMap.get(key2);
             if (activeEntry) {
                 // Update the logic to process this entry instead
                 // But for now let's just proceed.
             }
        }

        const valueNum = parseFloat(val);
        const isValidValue = !isNaN(valueNum) && valueNum !== 0;

        if (activeEntry) {
          if (isValidValue) {
            // Update existing
            // Clone to avoid ref issues if we pushed usage of same obj
            const updated = JSON.parse(JSON.stringify(activeEntry));
            updated.PtRealization.Element.Fields.Qu = val; // Keep as string or number? Original is string "9.65"
            updated.PtRealization.Element.Fields.DaTi = targetDateStr; // Ensure date is correct
            finalPayloads.push(updated);
          } else {
            // Value removed/zero -> Do not add to finalPayloads (Delete)
          }
        } else if (isValidValue) {
          // Create NEW entry
          const template = userTemplates.get(user.id);
          if (template) {
            const newEntry = JSON.parse(JSON.stringify(template));
            const f = newEntry.PtRealization.Element.Fields;
            
            f.DaTi = targetDateStr;
            f.ItCd = code; // Use the specific item code (e.g. Overtime)
            f.Qu = val;
            f.PcId = user.id;
            
            // VaIt logic: 1 for Hours/Overtime, 6 for Distance/Allowance? based on original mapping script
            // Quick fix: derive VaIt based on code
            if (code === ITEM_CODES.DISTANCE || code.startsWith("FK13")) {
                f.VaIt = "6";
            } else {
                f.VaIt = "1";
            }

            finalPayloads.push(newEntry);
          } else {
             console.warn(`Cannot create entry for User ${user.id}: No template found`);
          }
        }
      });
    });
  });

  // 4. Sort
  // By PcId (ASC), then DaTi (ASC)
  finalPayloads.sort((a, b) => {
    const pA = a.PtRealization.Element.Fields;
    const pB = b.PtRealization.Element.Fields;

    // Convert PcId to number for correct numeric sort (1, 2, 10 instead of 1, 10, 2)
    const idA = parseInt(pA.PcId) || 0;
    const idB = parseInt(pB.PcId) || 0;

    if (idA !== idB) return idA - idB;

    return pA.DaTi.localeCompare(pB.DaTi);
  });

  return finalPayloads;
};

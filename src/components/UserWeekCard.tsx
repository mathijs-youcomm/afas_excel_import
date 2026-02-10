export type DayData = {
  hours: string;
  overtime: string;
  distance: string;
  allowance: string;
};

export type WeeklyUserData = {
  id: string;
  name: string;
  days: Record<string, DayData>; // Keys: "ma", "di", "wo", "do", "vr", "za", "zo"
};

interface UserWeekCardProps {
  user: WeeklyUserData;
  originalUser?: WeeklyUserData;
  onChange: (userId: string, day: string, field: keyof DayData, value: string) => void;
  readOnly?: boolean;
}

const DAYS = ["ma", "di", "wo", "do", "vr", "za", "zo"];
const HEADERS = ["Dag", "Uur", "Over", "KM", "€"];

export default function UserWeekCard({ user, originalUser, onChange, readOnly = false }: UserWeekCardProps) {
  return (
    <div className="
      flex flex-col gap-3 p-4 rounded-xl 
      bg-container1 border border-container1-border 
      shadow-sm hover:shadow-md transition-all duration-300
      min-w-[300px] max-w-sm flex-1
      animate-in fade-in zoom-in-95
    ">
      {/* Header: Name */}
      <div className="pb-2 border-b border-container1-border">
        <h3 className="font-semibold text-title truncate text-lg">{user.name}</h3>
      </div>

      {/* Grid Header */}
      <div className="grid grid-cols-5 gap-2 text-xs font-medium text-container2 uppercase tracking-wide text-center">
        {HEADERS.map((h) => (
          <div key={h}>{h}</div>
        ))}
      </div>

      {/* Days Rows */}
      <div className="flex flex-col gap-1">
        {DAYS.map((day) => (
          <DayRow
            key={day}
            day={day}
            data={user.days[day] || { hours: "", overtime: "", distance: "", allowance: "" }}
            originalData={originalUser?.days[day]}
            onChange={(field, val) => onChange(user.id, day, field, val)}
            readOnly={readOnly}
          />
        ))}
      </div>
    </div>
  );
}

function DayRow({
  day,
  data,
  originalData,
  onChange,
  readOnly,
}: {
  day: string;
  data: DayData;
  originalData?: DayData;
  onChange: (field: keyof DayData, value: string) => void;
  readOnly?: boolean;
}) {
  return (
    <div className="grid grid-cols-5 gap-2 items-center hover:bg-container1-hover/50 rounded-md p-1 transition-colors group">
      {/* Day Label */}
      <div className="text-sm font-medium text-common uppercase text-center">{day}</div>

      {/* Inputs */}
      <CompactInput
        value={data.hours}
        originalValue={originalData?.hours}
        onChange={(v) => onChange("hours", v)}
        placeholder="-"
        readOnly={readOnly}
      />
      <CompactInput
        value={data.overtime}
        originalValue={originalData?.overtime}
        onChange={(v) => onChange("overtime", v)}
        placeholder="-"
        readOnly={readOnly}
      />
      <CompactInput
        value={data.distance}
        originalValue={originalData?.distance}
        onChange={(v) => onChange("distance", v)}
        placeholder="-"
        readOnly={readOnly}
      />
      <CompactInput
        value={data.allowance}
        originalValue={originalData?.allowance}
        onChange={(v) => onChange("allowance", v)}
        placeholder="-"
        readOnly={readOnly}
      />
    </div>
  );
}

function CompactInput({
  value,
  originalValue,
  onChange,
  placeholder,
  readOnly,
}: {
  value: string;
  originalValue?: string;
  onChange: (val: string) => void;
  placeholder?: string;
  readOnly?: boolean;
}) {
  const isChanged = originalValue !== undefined && value !== originalValue;

  if (readOnly) {
    return (
      <div className={`
        w-full text-center text-sm text-title p-1
        ${!value || value === "" ? "text-container2/50" : ""}
      `}>
        {value || placeholder}
      </div>
    );
  }

  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`
        w-full text-center text-sm text-title
        border-none p-0 rounded-sm
        focus:outline-none focus:ring-0
        placeholder:text-container2/50
        border-b border-transparent group-hover:border-container2-border/30 focus:border-primary
        transition-all duration-200
        ${isChanged ? "bg-primary text-primary-foreground font-semibold" : "bg-transparent"}
      `}
    />
  );
}

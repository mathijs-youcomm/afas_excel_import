import { useState, useEffect } from "react";

export interface UserData {
  id: string;
  name: string;
  avatar: string;
  monday: string;
  overtime: string;
  distance: string;
  allowance: string;
}

interface UserRowProps {
  user: UserData;
  onChange: (id: string, field: keyof UserData, value: string) => void;
}

export default function UserRow({ user, onChange }: UserRowProps) {
  // Local state for smooth typing, though we could rely on parent state if performance is fine
  const [localData, setLocalData] = useState(user);

  useEffect(() => {
    setLocalData(user);
  }, [user]);

  const handleChange = (field: keyof UserData, value: string) => {
    setLocalData((prev) => ({ ...prev, [field]: value }));
    onChange(user.id, field, value);
  };

  return (
    <div className="flex flex-col md:flex-row items-center gap-4 p-4 rounded-xl bg-container1 border border-container1-border hover:border-primary/50 transition-all duration-300 shadow-sm hover:shadow-md animate-in fade-in zoom-in-95">
      {/* User Info */}
      <div className="flex items-center gap-3 min-w-[200px] w-full md:w-auto">
        <img
          src={user.avatar}
          alt={user.name}
          className="w-10 h-10 rounded-full object-cover border-2 border-container2-border"
        />
        <div className="font-semibold text-title truncate">{user.name}</div>
      </div>

      {/* Inputs Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 w-full">
        <InputGroup
          label="Maandag (Uur)"
          value={localData.monday}
          onChange={(v) => handleChange("monday", v)}
          placeholder="7:00"
        />
        <InputGroup
          label="Overuren"
          value={localData.overtime}
          onChange={(v) => handleChange("overtime", v)}
          placeholder="0"
        />
        <InputGroup
          label="Afstand"
          value={localData.distance}
          onChange={(v) => handleChange("distance", v)}
          placeholder="0km"
        />
        <InputGroup
          label="Vergoeding"
          value={localData.allowance}
          onChange={(v) => handleChange("allowance", v)}
          placeholder="$0.00"
        />
      </div>
    </div>
  );
}

function InputGroup({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="flex flex-col gap-1 w-full relative group">
      <label className="text-xs text-common font-medium uppercase tracking-wider ml-1">
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="
          w-full px-3 py-2 rounded-lg
          bg-background text-title
          border border-container2-border
          focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary
          placeholder:text-container2
          transition-all duration-200
        "
      />
    </div>
  );
}

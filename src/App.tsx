import { useState, useEffect } from 'react'
import UserWeekCard, { type WeeklyUserData, type DayData } from './components/UserWeekCard'
import generatedPayloads from '../scripts/generatedPayloads.json'
import { transformPayloadsToUsers, transformUsersToPayloads } from './utils/dataTransformer'

export default function App() {
  const [users, setUsers] = useState<WeeklyUserData[]>([])
  const [originalUsers, setOriginalUsers] = useState<WeeklyUserData[]>([])
  const [hasChanges, setHasChanges] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  // Load initial data
  useEffect(() => {
    const transformedUsers = transformPayloadsToUsers(generatedPayloads);
    setUsers(transformedUsers);
    setOriginalUsers(JSON.parse(JSON.stringify(transformedUsers))); // Deep copy for comparison
  }, [])

  // Check for changes whenever users state updates
  useEffect(() => {
    if (originalUsers.length === 0) return;
    const isDirty = JSON.stringify(users) !== JSON.stringify(originalUsers);
    setHasChanges(isDirty);
  }, [users, originalUsers]);

  const handleUserChange = (userId: string, day: string, field: keyof DayData, value: string) => {
    setUsers(prev => prev.map(u => {
      if (u.id !== userId) return u;
      return {
        ...u,
        days: {
          ...u.days,
          [day]: {
            ...u.days[day],
            [field]: value
          }
        }
      };
    }));
  };

  const handleSave = async () => {
    if (!hasChanges || isSaving) return;
    setIsSaving(true);
    
    try {
      console.log("Saving changes...");
      const updatedPayloads = transformUsersToPayloads(users, generatedPayloads);
      
      const response = await fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedPayloads)
      });

      if (!response.ok) throw new Error("Failed to save");

      // Update original state to current state on success
      setOriginalUsers(JSON.parse(JSON.stringify(users)));
      setHasChanges(false);
      console.log("Saved successfully!");
    } catch (error) {
      console.error("Error saving:", error);
      alert("Failed to save changes. Check console.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className='w-full min-h-screen h-full bg-background text-title flex flex-col relative'>
      {/* Header */}
      <header className='p-6 border-b border-container1-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10'>
        <div className="max-w-[1400px] mx-auto">
          <h1 className='text-3xl font-bold bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent mb-2'>
            Weekly Dashboard
          </h1>
          <p className="text-container2">Manage user hours, overtime, and allowances for the week.</p>
        </div>
      </header>
      
      {/* Main Content */}
      <main className='flex-1 p-6 overflow-y-auto'>
        <div className='max-w-[1400px] mx-auto flex flex-row flex-wrap gap-4 items-start content-start pb-24'>
          {users.length > 0 ? (
            users.map(user => {
              const originalUser = originalUsers.find(u => u.id === user.id);
              return (
                <UserWeekCard 
                  key={user.id} 
                  user={user} 
                  originalUser={originalUser}
                  onChange={handleUserChange} 
                />
              );
            })
          ) : (
            <div className="w-full text-center py-12 text-container2 border-2 border-dashed border-container1-border rounded-xl">
              No users found.
            </div>
          )}
        </div>
      </main>

      {/* Floating Save Bar */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t border-container1-border flex justify-center z-20 shadow-lg">
         <button
          onClick={handleSave}
          disabled={!hasChanges}
          className={`
            px-8 py-3 rounded-lg font-bold text-white shadow-md transition-all duration-300 transform
            ${hasChanges && !isSaving
              ? "bg-primary hover:bg-primary-hover hover:scale-105" 
              : "bg-primary/40 cursor-not-allowed opacity-80"}
          `}
        >
          {isSaving ? "Saving..." : hasChanges ? "Save Changes" : "No Changes"}
        </button>
      </div>
    </div>
  )
}

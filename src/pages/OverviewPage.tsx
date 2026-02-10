import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import UserWeekCard, { type WeeklyUserData, type DayData } from '../components/UserWeekCard';
import { transformPayloadsToUsers } from '../utils/dataTransformer';
import '../scrollbar-white.css';

// Feature flag - set to false to disable hours editing
const ENABLE_HOURS_EDITING = false;

export default function OverviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [inputId, setInputId] = useState('');
  const [users, setUsers] = useState<WeeklyUserData[]>([]);
  const [originalUsers, setOriginalUsers] = useState<WeeklyUserData[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      // No ID provided - show input form
      setIsLoading(false);
      return;
    }

    const fetchPayload = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/payloads/${id}`);
        
        if (!response.ok) {
          if (response.status === 404) {
            throw new Error('Payload niet gevonden of verlopen.');
          }
          throw new Error('Kon payload niet ophalen');
        }

        const data = await response.json();
        const transformedUsers = transformPayloadsToUsers(data);
        
        setUsers(transformedUsers);
        setOriginalUsers(JSON.parse(JSON.stringify(transformedUsers)));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Er is een fout opgetreden');
      } finally {
        setIsLoading(false);
      }
    };

    fetchPayload();
  }, [id]);

  const handleUserChange = (userId: string, day: string, field: keyof DayData, value: string) => {
    if (!ENABLE_HOURS_EDITING) return;
    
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

  const handleSubmitId = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedId = inputId.trim();
    
    if (!trimmedId) {
      setError('Voer een ID in');
      return;
    }
    
    navigate(`/overview/${trimmedId}`);
  };

  // No ID provided - show ID input form
  if (!id) {
    return (
      <div className="w-full min-h-screen bg-background text-title flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-title mb-2">
              Overzicht Bekijken
            </h1>
            <p className="text-common">
              Voer je ID in om het urenoverzicht te bekijken
            </p>
          </div>
          
          <form onSubmit={handleSubmitId} className="space-y-4">
            <div>
              <label htmlFor="id-input" className="block text-sm font-medium text-common mb-2">
                Voer hier je ID in
              </label>
              <input
                id="id-input"
                type="text"
                value={inputId}
                onChange={(e) => {
                  setInputId(e.target.value);
                  setError(null);
                }}
                placeholder="bijv. a1b2c3d4-5678-90ab-cdef"
                className="w-full px-4 py-3 bg-container1 border border-container1-border rounded-lg text-title placeholder:text-container2 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
            
            {error && (
              <div className="p-3 bg-wrong/10 border border-wrong/30 rounded-lg text-wrong text-sm">
                {error}
              </div>
            )}
            
            <button
              type="submit"
              className="w-full px-6 py-3 bg-primary hover:bg-primary-hover text-title-primary font-bold rounded-lg transition-colors"
            >
              Bekijk Overzicht
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="w-full min-h-screen bg-background text-title flex items-center justify-center">
        <div className="text-center">
          <svg className="w-12 h-12 text-primary animate-spin mx-auto mb-4" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <p className="text-lg text-common">Laden...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full min-h-screen bg-background text-title flex items-center justify-center">
        <div className="text-center max-w-md p-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-wrong/10 flex items-center justify-center">
            <svg className="w-8 h-8 text-wrong" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-title mb-2">Fout</h2>
          <p className="text-common mb-6">{error}</p>
          <button 
            onClick={() => navigate('/overview')}
            className="inline-block px-6 py-3 bg-primary hover:bg-primary-hover text-title-primary font-bold rounded-lg transition-colors"
          >
            Terug
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen h-full bg-background text-title flex flex-col">
      {/* Return button */}
      <div className="p-4">
        <button 
          onClick={() => navigate('/overview')}
          className="inline-flex items-center gap-2 px-4 py-2 bg-container1 border border-container1-border rounded-lg hover:bg-container1-hover transition-colors text-common"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Terug
        </button>
      </div>

      {/* Main Content */}
      <main className="flex-1 p-6 pt-0 overflow-y-auto">
        <div className="max-w-[1400px] mx-auto flex flex-row flex-wrap gap-4 items-start content-start">
          {users.length > 0 ? (
            users.map(user => {
              const originalUser = originalUsers.find(u => u.id === user.id);
              return (
                <UserWeekCard 
                  key={user.id} 
                  user={user} 
                  originalUser={originalUser}
                  onChange={handleUserChange}
                  readOnly={!ENABLE_HOURS_EDITING}
                />
              );
            })
          ) : (
            <div className="w-full text-center py-12 text-common border-2 border-dashed border-container1-border rounded-xl">
              Geen gebruikers gevonden in deze payload.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

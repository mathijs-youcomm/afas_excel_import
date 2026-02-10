import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../scrollbar-white.css';

export default function HomePage() {
  const [id, setId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedId = id.trim();
    
    if (!trimmedId) {
      setError('Voer een ID in');
      return;
    }
    
    navigate(`/overview/${trimmedId}`);
  };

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
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="id-input" className="block text-sm font-medium text-common mb-2">
              Voer hier je ID in
            </label>
            <input
              id="id-input"
              type="text"
              value={id}
              onChange={(e) => {
                setId(e.target.value);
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

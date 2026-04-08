import React, { useState, useEffect } from 'react';
import { 
  UserPlus, 
  Scan, 
  Users, 
  Home, 
  ChevronRight, 
  Trash2, 
  Eye, 
  Edit, 
  Search, 
  Upload, 
  Printer, 
  AlertCircle, 
  CheckCircle2, 
  Loader2, 
  Save, 
  X, 
  BookOpen, 
  MapPin, 
  Key,
  Download
} from 'lucide-react';

// --- Types & Interfaces ---
interface StudentProfile {
  id: string;
  timestamp: string;
  method: 'manual' | 'ai';
  // Personal
  studentName: string;
  surname: string;
  fatherName: string;
  fatherOccupation: string;
  motherName: string;
  dob: string;
  contactNo: string;
  email: string;
  gender: string;
  medicalDiseases: string; // 'Yes' | 'No'
  medicalDetails?: string;
  fromAhmedabad: string; // 'Yes' | 'No'
  residentType: string; // 'Hostel' | 'Dayscholar' | 'PG'
  // Address & Transport
  transportation: string; // 'Bus' | 'Self' | 'Van'
  area: string;
  currentAddress: string;
  // Academic
  course: string;
  trainingType: string;
  college: string;
  degree: string;
  semester: string;
  reference: string;
  // Photos (base64)
  studentPhoto: string;
  aadhaarPhoto: string;
}

const INITIAL_PROFILE: StudentProfile = {
  id: '',
  timestamp: '',
  method: 'manual',
  studentName: '',
  surname: '',
  fatherName: '',
  fatherOccupation: '',
  motherName: '',
  dob: '',
  contactNo: '',
  email: '',
  gender: 'Male',
  medicalDiseases: 'No',
  medicalDetails: '',
  fromAhmedabad: 'No',
  residentType: 'Dayscholar',
  transportation: 'Self',
  area: '',
  currentAddress: '',
  course: '',
  trainingType: '',
  college: '',
  degree: '',
  semester: '',
  reference: '',
  studentPhoto: '',
  aadhaarPhoto: '',
};

function App() {
  const [currentView, setCurrentView] = useState<'home' | 'manual' | 'scan' | 'profiles' | 'view' | 'edit'>('home');
  const [profiles, setProfiles] = useState<StudentProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [formData, setFormData] = useState<StudentProfile>(INITIAL_PROFILE);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  // OCR specific states
  const [geminiApiKey, setGeminiApiKey] = useState<string>(localStorage.getItem('gemini_api_key') || '');
  const [geminiModel, setGeminiModel] = useState<string>(localStorage.getItem('gemini_model') || '');
  const [isScanning, setIsScanning] = useState(false);
  const [scannedImage, setScannedImage] = useState<string | null>(null);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('admission_profiles');
    if (saved) {
      try {
        setProfiles(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load profiles", e);
      }
    }
  }, []);

  const saveProfilesToStorage = (updated: StudentProfile[]) => {
    setProfiles(updated);
    localStorage.setItem('admission_profiles', JSON.stringify(updated));
  };

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (currentView === 'edit' && activeProfileId) {
      const updated = profiles.map(p => p.id === activeProfileId ? { ...formData, timestamp: new Date().toLocaleString() } : p);
      saveProfilesToStorage(updated);
      showToast('Profile updated successfully!');
      setCurrentView('profiles');
    } else {
      const newProfile: StudentProfile = {
        ...formData,
        id: 'std_' + Date.now() + Math.random().toString(36).substr(2, 5),
        timestamp: new Date().toLocaleString(),
      };
      saveProfilesToStorage([newProfile, ...profiles]);
      showToast('Student admitted successfully!');
      setCurrentView('profiles');
    }
    setFormData(INITIAL_PROFILE);
  };

  const handleEditClick = (profile: StudentProfile) => {
    setFormData(profile);
    setActiveProfileId(profile.id);
    setCurrentView('edit');
  };

  const handleDelete = (id: string) => {
    if (window.confirm("Are you sure you want to delete this profile?")) {
      const updated = profiles.filter(p => p.id !== id);
      saveProfilesToStorage(updated);
      showToast('Profile deleted successfully!');
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: 'studentPhoto' | 'aadhaarPhoto') => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        showToast('File size should be less than 2MB', 'error');
        return;
      }
      try {
        const base64 = await fileToBase64(file);
        setFormData(prev => ({ ...prev, [field]: base64 }));
        if (field === 'studentPhoto' && currentView === 'scan') {
          setScannedImage(base64);
        }
      } catch (err) {
        showToast('Error uploading file', 'error');
      }
    }
  };

  const handleGeminiScan = async () => {
    if (!geminiApiKey || !geminiModel) {
      setShowApiKeyModal(true);
      return;
    }
    if (!scannedImage) {
      showToast('Please upload an image to scan', 'error');
      return;
    }

    setIsScanning(true);
    try {
      const base64Clean = scannedImage.split(',')[1];
      
      const prompt = `You are an AI data extractor. Extract data from this handwritten/printed admission form image. Return ONLY valid JSON matching this schema, fill empty strings if not found:
      {
        "studentName": "string",
        "surname": "string",
        "fatherName": "string",
        "fatherOccupation": "string",
        "motherName": "string",
        "dob": "YYYY-MM-DD",
        "contactNo": "string",
        "email": "string",
        "gender": "Male | Female | Other",
        "medicalDiseases": "Yes | No",
        "medicalDetails": "string",
        "fromAhmedabad": "Yes | No",
        "residentType": "Hostel | Dayscholar | PG",
        "transportation": "Bus | Self | Van",
        "area": "string",
        "currentAddress": "string",
        "course": "string",
        "trainingType": "string",
        "college": "string",
        "degree": "string",
        "semester": "string",
        "reference": "string"
      }`;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiApiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: base64Clean
                }
              }
            ]
          }],
          generationConfig: {
            responseMimeType: "application/json",
          }
        })
      });

      if (!response.ok) {
        throw new Error('API request failed. Verify your key.');
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (text) {
        const extracted = JSON.parse(text);
        setFormData({
          ...INITIAL_PROFILE,
          ...extracted,
          method: 'ai',
          studentPhoto: scannedImage, // Use uploaded scan as student photo for convenience, or leave empty
        });
        showToast('Form scanned successfully! Review data below.');
        setCurrentView('manual'); // Redirect to form to review and save
      } else {
        throw new Error('No text returned from Gemini');
      }

    } catch (error: any) {
      console.error(error);
      showToast(error.message || 'Error parsing image with Gemini', 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const activeProfile = profiles.find(p => p.id === activeProfileId) || INITIAL_PROFILE;

  const filteredProfiles = profiles.filter(p => 
    `${p.studentName} ${p.surname} ${p.email} ${p.course}`.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 print:bg-white font-sans text-slate-800">
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 flex items-center p-4 mb-4 text-sm rounded-lg shadow-lg border transition-all duration-300 ${
          toast.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-red-50 text-red-800 border-red-200'
        } print:hidden`}>
          {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5 mr-2" /> : <AlertCircle className="w-5 h-5 mr-2" />}
          <span className="font-medium">{toast.message}</span>
        </div>
      )}

      {/* API Key Modal */}
      {showApiKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 print:hidden">
          <div className="bg-white p-6 rounded-xl shadow-2xl max-w-md w-full mx-4">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Key className="w-5 h-5 text-indigo-600" /> Configure Gemini API
              </h3>
              <button onClick={() => setShowApiKeyModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 mb-4">Please enter your Google Gemini API Key and Model Name to use OCR feature. They are stored locally.</p>
            <input 
              type="password"
              placeholder="Enter Gemini API Key"
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 mb-3"
            />
            <input 
              type="text"
              placeholder="Enter Gemini Model (e.g. gemini-2.5-flash)"
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 mb-4"
            />
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setShowApiKeyModal(false)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  if(!geminiApiKey || !geminiModel) {
                    showToast('Please enter both API key and model', 'error');
                    return;
                  }
                  localStorage.setItem('gemini_api_key', geminiApiKey);
                  localStorage.setItem('gemini_model', geminiModel);
                  setShowApiKeyModal(false);
                  showToast('Configuration saved successfully!');
                }}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium"
              >
                Save Key
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Navigation (Hidden during print) */}
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-100 print:hidden shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center cursor-pointer" onClick={() => setCurrentView('home')}>
              <span className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600">
                Akash Technolabs
              </span>
            </div>
            <div className="flex space-x-1 sm:space-x-4 items-center">
              {[
                { label: 'Home', icon: Home, view: 'home' },
                { label: 'Manual Form', icon: UserPlus, view: 'manual' },
                { label: 'AI Scan', icon: Scan, view: 'scan' },
                { label: 'Profiles', icon: Users, view: 'profiles' },
              ].map((item) => (
                <button
                  key={item.view}
                  onClick={() => {
                    setCurrentView(item.view as any);
                    if (item.view === 'manual') setFormData(INITIAL_PROFILE);
                  }}
                  className={`flex items-center justify-center p-2.5 sm:px-3 sm:py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
                    currentView === item.view
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                  title={item.label}
                >
                  <item.icon className="w-5 h-5 sm:w-4 sm:h-4 sm:mr-2" />
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 print:p-0 print:max-w-none">
        
        {/* VIEW: HOME */}
        {currentView === 'home' && (
          <div>
            <div className="text-center mb-12">
              <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight sm:text-5xl mb-4">
                Student Admission Portal
              </h1>
              <p className="text-xl text-slate-600 max-w-2xl mx-auto">
                Streamline your admissions process with manual entry or cutting-edge AI OCR.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {/* Card 1: Manual */}
              <div 
                className="bg-white rounded-2xl shadow-xl p-8 cursor-pointer transform transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl border border-slate-100 flex flex-col items-center text-center"
                onClick={() => { setFormData(INITIAL_PROFILE); setCurrentView('manual'); }}
              >
                <div className="p-4 bg-indigo-100 rounded-full mb-6">
                  <UserPlus className="w-10 h-10 text-indigo-600" />
                </div>
                <h3 className="text-2xl font-bold text-slate-900 mb-2">Manual Admission</h3>
                <p className="text-slate-600 mb-6 flex-grow">Traditional entry with a comprehensive form for full accuracy and details.</p>
                <button className="flex items-center text-indigo-600 font-semibold hover:text-indigo-700">
                  Open Form <ChevronRight className="w-5 h-5 ml-1" />
                </button>
              </div>

              {/* Card 2: AI Scan */}
              <div 
                className="bg-white rounded-2xl shadow-xl p-8 cursor-pointer transform transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl border border-slate-100 flex flex-col items-center text-center"
                onClick={() => setCurrentView('scan')}
              >
                <div className="p-4 bg-purple-100 rounded-full mb-6">
                  <Scan className="w-10 h-10 text-purple-600" />
                </div>
                <h3 className="text-2xl font-bold text-slate-900 mb-2">AI OCR Admission</h3>
                <p className="text-slate-600 mb-6 flex-grow">Scan written forms with Google Gemini API to auto-fill fields in seconds.</p>
                <button className="flex items-center text-purple-600 font-semibold hover:text-purple-700">
                  Scan Now <ChevronRight className="w-5 h-5 ml-1" />
                </button>
              </div>

              {/* Card 3: Profiles */}
              <div 
                className="bg-white rounded-2xl shadow-xl p-8 cursor-pointer transform transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl border border-slate-100 flex flex-col items-center text-center"
                onClick={() => setCurrentView('profiles')}
              >
                <div className="p-4 bg-emerald-100 rounded-full mb-6">
                  <Users className="w-10 h-10 text-emerald-600" />
                </div>
                <h3 className="text-2xl font-bold text-slate-900 mb-2">Manage Profiles</h3>
                <p className="text-slate-600 mb-6 flex-grow">View, edit, or delete submitted admission records. Generate print-ready profiles.</p>
                <button className="flex items-center text-emerald-600 font-semibold hover:text-emerald-700">
                  View Database <ChevronRight className="w-5 h-5 ml-1" />
                </button>
              </div>
            </div>

            <div className="mt-12 bg-white rounded-xl p-6 shadow-md flex items-center justify-between border border-slate-100">
              <div>
                <h4 className="text-lg font-bold text-slate-900">Total Registered Profiles</h4>
                <p className="text-sm text-slate-600">Local Storage persistence active</p>
              </div>
              <div className="text-4xl font-black text-indigo-600">{profiles.length}</div>
            </div>
          </div>
        )}

        {/* VIEW: MANUAL FORM & EDIT FORM */}
        {(currentView === 'manual' || currentView === 'edit') && (
          <div className="max-w-4xl mx-auto">
            <div className="mb-6 text-center md:text-left">
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
                {currentView === 'edit' ? 'Edit Admission Profile' : formData.method === 'ai' ? 'Review Scanned Data' : 'Manual Admission Entry'}
              </h1>
            </div>


            <form onSubmit={handleFormSubmit} className="space-y-8">
              {/* Photo Section */}
              <div className="bg-white p-6 rounded-xl shadow-md border border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Student Passport Photo</label>
                  <div className="flex items-center space-x-4">
                    {formData.studentPhoto ? (
                      <img src={formData.studentPhoto} alt="Student" className="w-24 h-24 object-cover rounded-lg border-2 border-slate-200" />
                    ) : (
                      <div className="w-24 h-24 rounded-lg bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center">
                        <Upload className="w-8 h-8 text-slate-400" />
                      </div>
                    )}
                    <div className="flex flex-col items-start gap-2">
                      <input 
                        type="file" 
                        accept="image/*" 
                        id="student-photo" 
                        className="hidden" 
                        onChange={(e) => handlePhotoUpload(e, 'studentPhoto')} 
                      />
                      <label htmlFor="student-photo" className="px-4 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer shadow-sm">
                        Upload Image
                      </label>
                      <p className="text-xs text-slate-500">Max 2MB</p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Aadhaar Card Copy</label>
                  <div className="flex items-center space-x-4">
                    {formData.aadhaarPhoto ? (
                      <img src={formData.aadhaarPhoto} alt="Aadhaar" className="w-24 h-24 object-cover rounded-lg border-2 border-slate-200" />
                    ) : (
                      <div className="w-24 h-24 rounded-lg bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center">
                        <Upload className="w-8 h-8 text-slate-400" />
                      </div>
                    )}
                    <div className="flex flex-col items-start gap-2">
                      <input 
                        type="file" 
                        accept="image/*" 
                        id="aadhaar-photo" 
                        className="hidden" 
                        onChange={(e) => handlePhotoUpload(e, 'aadhaarPhoto')} 
                      />
                      <label htmlFor="aadhaar-photo" className="px-4 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer shadow-sm">
                        Upload Image
                      </label>
                      <p className="text-xs text-slate-500">Max 2MB</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Personal Details */}
              <div className="bg-white p-6 rounded-xl shadow-md border border-slate-100">
                <div className="flex items-center mb-4 pb-2 border-b border-slate-100">
                  <UserPlus className="w-5 h-5 text-indigo-600 mr-2" />
                  <h3 className="text-xl font-bold text-slate-900">Personal Details</h3>
                </div>
                <div className="grid md:grid-cols-3 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Student Name <span className="text-red-500">*</span></label>
                    <input type="text" required value={formData.studentName} onChange={(e) => setFormData({...formData, studentName: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Surname <span className="text-red-500">*</span></label>
                    <input type="text" required value={formData.surname} onChange={(e) => setFormData({...formData, surname: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Gender <span className="text-red-500">*</span></label>
                    <select required value={formData.gender} onChange={(e) => setFormData({...formData, gender: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500">
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Date of Birth <span className="text-red-500">*</span></label>
                    <input type="date" required value={formData.dob} onChange={(e) => setFormData({...formData, dob: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Contact No <span className="text-red-500">*</span></label>
                    <input type="tel" required value={formData.contactNo} onChange={(e) => setFormData({...formData, contactNo: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Email <span className="text-red-500">*</span></label>
                    <input type="email" required value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Father's Name <span className="text-red-500">*</span></label>
                    <input type="text" required value={formData.fatherName} onChange={(e) => setFormData({...formData, fatherName: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Father's Occupation</label>
                    <input type="text" value={formData.fatherOccupation} onChange={(e) => setFormData({...formData, fatherOccupation: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Mother's Name</label>
                    <input type="text" value={formData.motherName} onChange={(e) => setFormData({...formData, motherName: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500" />
                  </div>
                </div>
              </div>

              {/* Residence & Health */}
              <div className="bg-white p-6 rounded-xl shadow-md border border-slate-100">
                <div className="flex items-center mb-4 pb-2 border-b border-slate-100">
                  <MapPin className="w-5 h-5 text-indigo-600 mr-2" />
                  <h3 className="text-xl font-bold text-slate-900">Health & Residence</h3>
                </div>
                <div className="grid md:grid-cols-3 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Medical Diseases?</label>
                    <select value={formData.medicalDiseases} onChange={(e) => setFormData({...formData, medicalDiseases: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg">
                      <option value="No">No</option>
                      <option value="Yes">Yes</option>
                    </select>
                  </div>
                  {formData.medicalDiseases === 'Yes' && (
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-slate-700 mb-1">Disease Details</label>
                      <input type="text" value={formData.medicalDetails} onChange={(e) => setFormData({...formData, medicalDetails: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">From Ahmedabad?</label>
                    <select value={formData.fromAhmedabad} onChange={(e) => setFormData({...formData, fromAhmedabad: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg">
                      <option value="No">No</option>
                      <option value="Yes">Yes</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Resident Type</label>
                    <select value={formData.residentType} onChange={(e) => setFormData({...formData, residentType: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg">
                      <option value="Home">Home</option>
                      <option value="Hostel">Hostel</option>
                      <option value="PG">PG</option>
                      <option value="Rent">Rent</option>
                      <option value="Relative">Relative</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Transportation</label>
                    <select value={formData.transportation} onChange={(e) => setFormData({...formData, transportation: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg">
                      <option value="Own Vehicle">Own Vehicle</option>
                      <option value="Metro">Metro</option>
                      <option value="BRTS">BRTS</option>
                      <option value="AMTS">AMTS</option>
                      <option value="Rapido">Rapido</option>
                      <option value="GSRTC">GSRTC</option>
                      <option value="Train">Train</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Area</label>
                    <input type="text" value={formData.area} onChange={(e) => setFormData({...formData, area: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Current Address <span className="text-red-500">*</span></label>
                    <textarea rows={4} required value={formData.currentAddress} onChange={(e) => setFormData({...formData, currentAddress: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                  </div>
                </div>
              </div>

              {/* Academics & Institute */}
              <div className="bg-white p-6 rounded-xl shadow-md border border-slate-100">
                <div className="flex items-center mb-4 pb-2 border-b border-slate-100">
                  <BookOpen className="w-5 h-5 text-indigo-600 mr-2" />
                  <h3 className="text-xl font-bold text-slate-900">Academic & Training Details</h3>
                </div>
                <div className="grid md:grid-cols-3 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Course <span className="text-red-500">*</span></label>
                    <input type="text" required value={formData.course} onChange={(e) => setFormData({...formData, course: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Training Type</label>
                    <select value={formData.trainingType} onChange={(e) => setFormData({...formData, trainingType: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg">
                      <option value="">None</option>
                      <option value="Professional Course">Professional Course</option>
                      <option value="Project Training">Project Training</option>
                      <option value="Internship">Internship</option>
                      <option value="120 Hours">120 Hours</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">College/University</label>
                    <input type="text" value={formData.college} onChange={(e) => setFormData({...formData, college: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Degree/Branch</label>
                    <input type="text" value={formData.degree} onChange={(e) => setFormData({...formData, degree: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Semester</label>
                    <input type="text" value={formData.semester} onChange={(e) => setFormData({...formData, semester: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Reference</label>
                    <select value={formData.trainingType} onChange={(e) => setFormData({...formData, trainingType: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg">
                      <option value="">None</option>
                      <option value="Google">Google</option>
                      <option value="Friends">Friends</option>
                      <option value="Relative">Relative</option>
                      <option value="College Faculty">College Faculty</option>
                      <option value="Social Media">Social Media</option>
                      <option value="Workshop">Workshop</option>
                      <option value="Seminar">Seminar</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-4">
                <button 
                  type="button" 
                  onClick={() => { setFormData(INITIAL_PROFILE); setCurrentView('home'); }} 
                  className="px-6 py-3 border border-slate-300 rounded-lg text-slate-700 font-semibold hover:bg-slate-50 shadow-sm"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold rounded-lg hover:from-indigo-700 hover:to-purple-700 shadow-md flex items-center"
                >
                  <Save className="w-5 h-5 mr-2" />
                  {currentView === 'edit' ? 'Update Profile' : 'Save & Admit Student'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* VIEW: SCAN AI */}
        {currentView === 'scan' && (
          <div className="max-w-3xl mx-auto">
            <div className="mb-6 text-center md:text-left">
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900">AI Admissions OCR Scan</h1>
            </div>

            <div className="bg-white p-8 rounded-xl shadow-md border border-slate-100 flex flex-col items-center">
              <div className="w-full max-w-lg mb-6">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium text-slate-700">Scan physical form image</span>
                  <button onClick={() => setShowApiKeyModal(true)} className="text-sm flex items-center text-indigo-600 hover:text-indigo-700 font-medium">
                    <Key className="w-4 h-4 mr-1" /> API Key
                  </button>
                </div>

                {!scannedImage ? (
                  <label className="flex flex-col items-center justify-center h-72 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:border-indigo-500 hover:bg-slate-50 transition-all duration-200">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <Upload className="w-12 h-12 text-slate-400 mb-4" />
                      <p className="mb-2 text-sm text-slate-700"><span className="font-semibold">Click to upload</span> or drag and drop</p>
                      <p className="text-xs text-slate-500">Form image (PNG, JPG up to 5MB)</p>
                    </div>
                    <input 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) setScannedImage(await fileToBase64(file));
                      }} 
                    />
                  </label>
                ) : (
                  <div className="relative h-72 w-full border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                    <img src={scannedImage} alt="Scanned view" className="w-full h-full object-contain" />
                    <button 
                      onClick={() => setScannedImage(null)} 
                      className="absolute top-2 right-2 p-1.5 bg-red-600 text-white rounded-full hover:bg-red-700 shadow-md"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <button 
                onClick={handleGeminiScan}
                disabled={isScanning || !scannedImage}
                className={`w-full max-w-md py-3 font-semibold rounded-lg text-white shadow-md flex items-center justify-center ${
                  isScanning || !scannedImage 
                    ? 'bg-slate-400 cursor-not-allowed' 
                    : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700'
                }`}
              >
                {isScanning ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Analyzing image with {geminiModel}...
                  </>
                ) : (
                  <>
                    <Scan className="w-5 h-5 mr-2" />
                    Extract Data with AI
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* VIEW: PROFILES LIST */}
        {currentView === 'profiles' && (
          <div>
            <div className="flex flex-col gap-4 mb-6 md:flex-row md:justify-between md:items-center">
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900 text-center md:text-left">Student Profiles</h1>
              
              <div className="flex flex-col w-full sm:w-auto sm:flex-row gap-3 items-center">
                <div className="relative w-full sm:max-w-xs">
                  <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Search students..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 pr-4 py-2 w-full sm:w-64 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button 
                  onClick={() => { setFormData(INITIAL_PROFILE); setCurrentView('manual'); }}
                  className="w-full sm:w-auto px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 shadow-sm flex items-center justify-center"
                >
                  <UserPlus className="w-4 h-4 mr-2" /> Add Student
                </button>
              </div>
            </div>

            {/* Mobile Cards View */}
            <div className="md:hidden space-y-4">
              {filteredProfiles.length === 0 ? (
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 text-center text-slate-500">
                  No profiles found. Try a different search.
                </div>
              ) : (
                filteredProfiles.map((profile) => (
                  <div key={profile.id} className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex flex-col gap-3 relative">
                    <div className="flex items-start gap-3 border-b border-slate-100 pb-3">
                      {profile.studentPhoto ? (
                        <img src={profile.studentPhoto} alt={profile.studentName} className="w-12 h-12 object-cover rounded-full border border-slate-200 shadow-sm" />
                      ) : (
                        <div className="w-12 h-12 bg-indigo-50 text-indigo-700 rounded-full flex items-center justify-center font-bold text-sm shadow-sm border border-indigo-100">
                          {profile.studentName[0]}{profile.surname[0]}
                        </div>
                      )}
                      <div className="pr-12">
                        <div className="font-bold text-slate-900">{profile.studentName} {profile.surname}</div>
                        <div className="text-xs text-slate-500 font-medium mb-1">{profile.course}</div>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          profile.method === 'ai' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                        }`}>
                          {profile.method === 'ai' ? 'AI OCR' : 'Manual'}
                        </span>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="flex flex-col space-y-0.5">
                        <span className="text-slate-400">Contact</span>
                        <span className="font-medium text-slate-800">{profile.contactNo}</span>
                      </div>
                      <div className="flex flex-col space-y-0.5">
                        <span className="text-slate-400">Date</span>
                        <span className="font-medium text-slate-800">{profile.timestamp.split(',')[0]}</span>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2 mt-1">
                      <button onClick={() => { setActiveProfileId(profile.id); setCurrentView('view'); }} className="flex-1 py-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors">
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                      <button onClick={() => handleEditClick(profile)} className="flex-1 py-2 text-amber-600 bg-amber-50 hover:bg-amber-100 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors">
                        <Edit className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button onClick={() => handleDelete(profile.id)} className="w-auto px-4 py-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg flex items-center justify-center transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 text-xs font-semibold uppercase tracking-wider">
                      <th className="px-6 py-4">Student</th>
                      <th className="px-6 py-4">Course</th>
                      <th className="px-6 py-4">Contact</th>
                      <th className="px-6 py-4">Source</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProfiles.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                          No profiles found. Try a different search or add a new profile.
                        </td>
                      </tr>
                    ) : (
                      filteredProfiles.map((profile) => (
                        <tr key={profile.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4 flex items-center space-x-3">
                            {profile.studentPhoto ? (
                              <img src={profile.studentPhoto} alt={profile.studentName} className="w-10 h-10 object-cover rounded-full border" />
                            ) : (
                              <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center font-bold text-slate-600 text-sm">
                                {profile.studentName[0]}{profile.surname[0]}
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-slate-900">{profile.studentName} {profile.surname}</div>
                              <div className="text-xs text-slate-500">{profile.gender} | ID: {profile.id.substring(4, 10).toUpperCase()}</div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm font-medium text-slate-800">{profile.course}</div>
                            <div className="text-xs text-slate-500">{profile.college || 'No college specified'}</div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-slate-800">{profile.contactNo}</div>
                            <div className="text-xs text-slate-500">{profile.email}</div>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              profile.method === 'ai' 
                                ? 'bg-purple-100 text-purple-800' 
                                : 'bg-blue-100 text-blue-800'
                            }`}>
                              {profile.method === 'ai' ? <Scan className="w-3 h-3 mr-1" /> : <UserPlus className="w-3 h-3 mr-1" />}
                              {profile.method === 'ai' ? 'AI OCR' : 'Manual'}
                            </span>
                            <div className="text-xs text-slate-400 mt-1">{profile.timestamp.split(',')[0]}</div>
                          </td>
                          <td className="px-6 py-4 text-right space-x-2">
                            <button 
                              onClick={() => { setActiveProfileId(profile.id); setCurrentView('view'); }} 
                              className="p-1.5 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-md"
                              title="View and Print Profile"
                            >
                              <Eye className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => handleEditClick(profile)} 
                              className="p-1.5 text-slate-600 hover:text-amber-600 hover:bg-slate-100 rounded-md"
                              title="Edit"
                            >
                              <Edit className="w-5 h-5" />
                            </button>
                            <button 
                              onClick={() => handleDelete(profile.id)} 
                              className="p-1.5 text-slate-600 hover:text-red-600 hover:bg-slate-100 rounded-md"
                              title="Delete"
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* VIEW: PHYSICAL PRINT PROFILE VIEW */}
        {currentView === 'view' && activeProfileId && (
          <div className="max-w-4xl mx-auto">
            <div className="flex gap-3 mb-6 print:hidden">
              <button 
                onClick={() => window.print()} 
                className="flex-1 px-4 py-3 sm:py-2 justify-center bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center shadow-md font-medium"
              >
                <Download className="w-4 h-4 mr-2" /> Download PDF
              </button>
              <button 
                onClick={() => window.print()} 
                className="flex-1 px-4 py-3 sm:py-2 justify-center bg-slate-900 text-white rounded-lg hover:bg-slate-800 flex items-center shadow-md font-medium"
              >
                <Printer className="w-4 h-4 mr-2" /> Print Form
              </button>
            </div>

            {/* Print Layout */}
            <div className="bg-white p-8 md:p-12 border border-slate-300 rounded-none shadow-xl print:shadow-none print:border-0 print:m-0 print:p-0 relative font-serif text-slate-900 print:text-black print:flex print:flex-col print:min-h-full">
              
              {/* Profile Header */}
              <div className="flex flex-col sm:flex-row justify-between items-center sm:items-end gap-3 sm:gap-0 pb-4 mb-4 border-b-2 border-slate-900 print:flex-row print:items-end print:gap-0 print:pb-3 print:mb-4">
                <div className="text-center sm:text-left print:text-left">
                  <h1 className="text-2xl sm:text-3xl font-black font-sans uppercase tracking-tight text-indigo-900 print:text-black print:text-2xl">Akash Technolabs</h1>
                  <p className="text-[10px] sm:text-sm font-sans tracking-wider text-slate-500 print:text-black uppercase print:text-xs">Official Student Admission Form</p>
                </div>
                <div className="text-center sm:text-right text-[10px] sm:text-xs font-sans print:text-right print:text-xs">
                  <div className="break-all">Form ID: {activeProfile.id.toUpperCase()}</div>
                  <div>Date: {activeProfile.timestamp.split(',')[0]}</div>
                </div>
              </div>

              {/* Flex row for Photo and Primary Info */}
              <div className="flex flex-col md:flex-row print:flex-row gap-6 mb-4 print:gap-5 print:mb-4">
                <div className="flex-shrink-0 mx-auto md:mx-0 print:mx-0">
                  <div className="w-32 h-40 print:w-28 print:h-36 border-2 border-slate-900 p-1 bg-white flex items-center justify-center">
                    {activeProfile.studentPhoto ? (
                      <img src={activeProfile.studentPhoto} alt="Student" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs text-slate-400 font-sans text-center print:text-xs">Passport Size Photo</span>
                    )}
                  </div>
                </div>
                
                <div className="flex-grow grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-y-3 sm:gap-y-2 gap-x-4 text-sm print:text-sm">
                  <div className="col-span-1 sm:col-span-2 text-2xl font-bold font-sans tracking-tight mb-1 border-b border-slate-200 pb-1 print:col-span-2 print:text-xl">
                    {activeProfile.studentName} {activeProfile.surname}
                  </div>
                  <div>
                    <span className="font-semibold font-sans text-slate-600 text-xs uppercase print:text-black print:text-xs">Course Selected:</span>
                    <p className="font-bold text-base mt-0.5 print:text-base">{activeProfile.course}</p>
                  </div>
                  <div>
                    <span className="font-semibold font-sans text-slate-600 text-xs uppercase print:text-black print:text-xs">Training Type:</span>
                    <p className="font-medium mt-0.5">{activeProfile.trainingType}</p>
                  </div>
                  <div>
                    <span className="font-semibold font-sans text-slate-600 text-xs uppercase print:text-black print:text-xs">Email ID:</span>
                    <p className="font-medium mt-0.5 break-all">{activeProfile.email}</p>
                  </div>
                  <div>
                    <span className="font-semibold font-sans text-slate-600 text-xs uppercase print:text-black print:text-xs">Contact No:</span>
                    <p className="font-medium mt-0.5">{activeProfile.contactNo}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-4 print:gap-4 mb-4 print:mb-3">
                {/* Personal Details Panel */}
                <div className="border border-slate-900">
                  <div className="bg-slate-900 text-white print:bg-black font-sans text-xs font-bold uppercase tracking-wider px-3 py-1.5 print:py-1.5 print:px-2 print:text-[11px]">
                    Personal Details
                  </div>
                  <div className="p-3 grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-y-2 gap-x-4 text-sm print:text-xs print:p-2.5">
                    <div>
                      <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Date of Birth:</span>
                      <p className="font-medium">{activeProfile.dob}</p>
                    </div>
                    <div>
                      <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Gender:</span>
                      <p className="font-medium">{activeProfile.gender}</p>
                    </div>
                    <div>
                      <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Resident Type:</span>
                      <p className="font-medium">{activeProfile.residentType}</p>
                    </div>
                    <div>
                      <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Father's Name:</span>
                      <p className="font-medium">{activeProfile.fatherName}</p>
                    </div>
                    <div>
                      <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Father's Occ:</span>
                      <p className="font-medium truncate">{activeProfile.fatherOccupation || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Mother's Name:</span>
                      <p className="font-medium truncate">{activeProfile.motherName || 'N/A'}</p>
                    </div>
                    <div>
                      <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Medical Disease:</span>
                      <p className="font-medium">{activeProfile.medicalDiseases}</p>
                    </div>
                    {activeProfile.medicalDiseases === 'Yes' && (
                      <div className="col-span-2">
                        <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Medical Details:</span>
                        <p className="font-medium text-xs">{activeProfile.medicalDetails}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Address & Logistics Panel */}
                <div className="border border-slate-900">
                  <div className="bg-slate-900 text-white print:bg-black font-sans text-xs font-bold uppercase tracking-wider px-3 py-1.5 print:py-1.5 print:px-2 print:text-[11px]">
                    Address & Transport
                  </div>
                  <div className="p-3 grid grid-cols-1 gap-y-2 gap-x-4 text-sm print:text-xs print:p-2.5">
                    <div>
                      <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Current Address:</span>
                      <p className="font-medium leading-snug">{activeProfile.currentAddress}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Area:</span>
                        <p className="font-medium">{activeProfile.area || 'N/A'}</p>
                      </div>
                      <div>
                        <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">From Ahmedabad?</span>
                        <p className="font-medium">{activeProfile.fromAhmedabad}</p>
                      </div>
                      <div>
                        <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Transport:</span>
                        <p className="font-medium">{activeProfile.transportation}</p>
                      </div>
                      <div>
                        <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Reference:</span>
                        <p className="font-medium">{activeProfile.reference || 'N/A'}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Academic Details */}
              <div className="mb-4 print:mb-3 border border-slate-900">
                <div className="bg-slate-900 text-white print:bg-black font-sans text-xs font-bold uppercase tracking-wider px-3 py-1.5 print:py-1.5 print:px-2 print:text-[11px]">
                  Academics & College
                </div>
                <div className="p-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 print:grid-cols-4 gap-y-2 gap-x-4 text-sm print:text-xs print:p-2.5">
                  <div className="col-span-1 sm:col-span-2 print:col-span-2">
                    <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">College / University:</span>
                    <p className="font-medium">{activeProfile.college || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Degree / Branch:</span>
                    <p className="font-medium">{activeProfile.degree || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="font-sans text-xs text-slate-600 print:text-black print:text-[10px]">Semester:</span>
                    <p className="font-medium">{activeProfile.semester || 'N/A'}</p>
                  </div>
                </div>
              </div>

              {/* Verification & ID Evidence */}
              {activeProfile.aadhaarPhoto && (
                <div className="mb-4 print:mb-3 border border-slate-900 page-break-inside-avoid">
                  <div className="bg-slate-900 text-white print:bg-black font-sans text-xs font-bold uppercase tracking-wider px-3 py-1.5 print:py-1.5 print:px-2 print:text-[11px]">
                    Identity Verification (Aadhaar Copy Attached)
                  </div>
                  <div className="p-3 flex justify-center print:p-2.5">
                    <div className="max-w-sm border border-slate-300 p-1">
                      <img src={activeProfile.aadhaarPhoto} alt="Aadhaar Evidence" className="max-h-32 print:max-h-32 object-contain" />
                    </div>
                  </div>
                </div>
              )}

              {/* Signatures */}
              <div className="mt-8 print:mt-10 grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-y-6 sm:gap-y-0 gap-x-12 page-break-inside-avoid">
                <div className="text-center">
                  <div className="h-12 print:h-20 flex items-end justify-center">
                    <div className="border-b border-dashed border-slate-900 w-full mx-6"></div>
                  </div>
                  <span className="font-sans text-xs text-slate-600 print:text-black uppercase mt-2 block print:text-xs">Student Signature</span>
                </div>
                <div className="text-center">
                  <div className="h-12 print:h-20 flex items-end justify-center">
                    <div className="border-b border-dashed border-slate-900 w-full mx-6"></div>
                  </div>
                  <span className="font-sans text-xs text-slate-600 print:text-black uppercase mt-2 block print:text-xs">Parent / Guardian Signature</span>
                </div>
              </div>

              {/* Horizontal Divider */}
              <div className="mt-8 print:mt-10"></div>

              {/* Dynamic Bottom Footer */}
              <div className="mt-6 print:mt-16 print:mb-2 flex justify-between items-end text-xs font-sans text-slate-400 print:text-black print:text-[10px] page-break-inside-avoid">
                <div className="pb-1">Processed via Akash Technolabs</div>
                
                <div className="text-center">
                  <div className="flex items-end justify-center mb-2">
                    <div className="w-48 print:w-64 border-b border-dashed border-slate-900"></div>
                  </div>
                  <span className="font-sans text-xs text-slate-600 print:text-black uppercase block print:text-xs">Authorized Sign / Stamp</span>
                </div>
              </div>

            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;

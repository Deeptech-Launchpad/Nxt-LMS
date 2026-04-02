import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import { Award, Download, Share2, Trophy, AlertCircle } from 'lucide-react';
import { PageLoader } from '../../components/SkeletonLoader';

const Certificates = () => {
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/users/progress')
      .then(r => setCertificates(r.data?.certificates || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5001/api').replace(/\/api\/?$/, '');

  if (loading) return <PageLoader />;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="page-title">My Certificates</h1>
        <p className="text-[#6B7280] text-sm mt-1">Your earned course completion certificates</p>
      </div>

      {certificates.length === 0 ? (
        <div className="card py-20 flex flex-col items-center gap-4 text-center">
          <div className="w-20 h-20 rounded-full bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center">
            <Trophy size={40} className="text-amber-400" />
          </div>
          <div>
            <p className="text-[16px] font-semibold text-[#1A1A2E] dark:text-slate-100">No certificates earned yet</p>
            <p className="text-sm text-[#6B7280] mt-1">Complete all courses in a batch to earn your certificate</p>
          </div>
          <a href="/user/dashboard"
            className="btn-primary text-sm mt-2">
            Go to Learning Path
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {certificates.map(cert => (
            <div
              key={cert.id}
              className="card border-2 border-amber-200 dark:border-amber-700/50 hover:shadow-lg transition-all"
            >
              {/* Header */}
              <div className="flex items-center gap-3 mb-4 pb-4 border-b border-amber-100 dark:border-amber-800/30">
                <div className="w-12 h-12 bg-gradient-to-br from-amber-400 to-amber-600 rounded-xl
                  flex items-center justify-center shadow-lg shadow-amber-200 dark:shadow-amber-900/30">
                  <Award size={24} className="text-white" />
                </div>
                <div>
                  <p className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">Certificate of Completion</p>
                  <h3 className="card-title text-[#1A1A2E] dark:text-slate-100 mt-0.5">
                    {cert.batch_name || 'Course Completion'}
                  </h3>
                </div>
              </div>

              {/* Details */}
              <div className="space-y-2 mb-5">
                <div className="flex justify-between text-sm">
                  <span className="text-[#6B7280]">Completion Date</span>
                  <span className="font-medium text-[#1A1A2E] dark:text-slate-200">
                    {new Date(cert.issued_at).toLocaleDateString('en-IN', {
                      day: 'numeric', month: 'long', year: 'numeric'
                    })}
                  </span>
                </div>
                {cert.certificate_uuid && (
                  <div className="flex justify-between text-sm">
                    <span className="text-[#6B7280]">Certificate ID</span>
                    <span className="font-mono text-xs text-[#1A1A2E] dark:text-slate-300 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 rounded">
                      {cert.certificate_uuid.slice(0, 12).toUpperCase()}
                    </span>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <a
                  href={`${baseUrl}/api/certificates/download/${cert.certificate_uuid}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-success flex-1 text-sm"
                >
                  <Download size={15} /> Download PDF
                </a>
                <button
                  onClick={() => {
                    if (navigator.share) {
                      navigator.share({ title: 'My Certificate', url: window.location.href });
                    } else {
                      navigator.clipboard.writeText(window.location.href);
                    }
                  }}
                  className="btn-secondary px-3"
                  title="Share certificate"
                >
                  <Share2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Certificates;

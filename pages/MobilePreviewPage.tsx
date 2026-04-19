import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { LoadingSpinner } from '../components/icons';

const MobilePreviewPage: React.FC = () => {
    const { projectId } = useParams<{ projectId: string }>();
    const [htmlContent, setHtmlContent] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchPreview = async () => {
            if (!projectId) {
                setError("Project ID is missing.");
                setLoading(false);
                return;
            }

            try {
                // Fetch from the dedicated mobile_previews collection
                const docRef = doc(db, 'mobile_previews', projectId);
                const docSnap = await getDoc(docRef);

                if (docSnap.exists()) {
                    setHtmlContent(docSnap.data().html);
                } else {
                    setError("Preview not found. Please regenerate the QR code.");
                }
            } catch (err: any) {
                console.error("Error fetching preview:", err);
                setError("Failed to load preview: " + err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchPreview();
    }, [projectId]);

    if (loading) {
        return (
            <div className="h-screen w-screen flex flex-col items-center justify-center bg-gray-900 text-white gap-4">
                <LoadingSpinner className="w-10 h-10 text-blue-500" />
                <p>Loading Mobile Preview...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="h-screen w-screen flex flex-col items-center justify-center bg-gray-900 text-white p-6 text-center">
                <div className="bg-red-500/10 p-4 rounded-xl border border-red-500/50">
                    <h3 className="text-xl font-bold text-red-400 mb-2">Error</h3>
                    <p>{error}</p>
                </div>
            </div>
        );
    }

    if (!htmlContent) return null;

    return (
        <iframe
            srcDoc={htmlContent}
            style={{
                border: 'none',
                width: '100vw',
                height: '100vh',
                position: 'fixed',
                top: 0,
                left: 0,
                backgroundColor: '#fff' // Default to white
            }}
            title="Mobile Preview"
            sandbox="allow-scripts allow-forms allow-same-origin allow-modals allow-popups allow-downloads"
        />
    );
};

export default MobilePreviewPage;

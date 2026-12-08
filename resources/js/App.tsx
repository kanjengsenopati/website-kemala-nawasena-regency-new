import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { FeedbackProvider } from './context/FeedbackContext';
import { PublicLayout } from './layouts/PublicLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { HomePage } from './pages/public/HomePage';
import { ProfilePage } from './pages/public/ProfilePage';
import { ClustersPage } from './pages/public/ClustersPage';
import { ClusterDetailPage } from './pages/public/ClusterDetailPage';
import { FacilitiesPage } from './pages/public/FacilitiesPage';
import { GalleryPage } from './pages/public/GalleryPage';
import { TrackRecordPage } from './pages/public/TrackRecordPage';
import { ContactPage } from './pages/public/ContactPage';
import { ArticleDetailPage } from './pages/public/ArticleDetailPage';
import { DedicatedTourPage } from './pages/public/DedicatedTourPage';
import { LoginPage } from './pages/admin/LoginPage';
import { DashboardPage } from './pages/admin/DashboardPage';
import { HeroBerandaAdminPage } from './pages/admin/HeroBerandaAdminPage';
import { UnitsAndTourAdminPage } from './pages/admin/UnitsAndTourAdminPage';
import { GalleryAdminPage } from './pages/admin/GalleryAdminPage';
import { ArticlesAdminPage } from './pages/admin/ArticlesAdminPage';
import { FaqsAdminPage } from './pages/admin/FaqsAdminPage';
import { UsersAdminPage } from './pages/admin/UsersAdminPage';
import { SettingsHubAdminPage } from './pages/admin/SettingsHubAdminPage';
import { InquiriesAdminPage } from './pages/admin/InquiriesAdminPage';

export function App() {
    return (
        <FeedbackProvider>
            <AuthProvider>
                <Routes>
                    {/* Public Editorial Website */}
                    <Route path="/" element={<PublicLayout><HomePage /></PublicLayout>} />
                    <Route path="/profil" element={<PublicLayout><ProfilePage /></PublicLayout>} />
                    <Route path="/hunian" element={<PublicLayout><ClustersPage /></PublicLayout>} />
                    <Route path="/hunian/:slug" element={<PublicLayout><ClusterDetailPage /></PublicLayout>} />
                    <Route path="/fasilitas" element={<PublicLayout><FacilitiesPage /></PublicLayout>} />
                    <Route path="/galeri" element={<PublicLayout><GalleryPage /></PublicLayout>} />
                    <Route path="/rekam-jejak" element={<PublicLayout><TrackRecordPage /></PublicLayout>} />
                    <Route path="/kontak" element={<PublicLayout><ContactPage /></PublicLayout>} />
                    <Route path="/berita/:slug" element={<PublicLayout><ArticleDetailPage /></PublicLayout>} />

                    {/* Dedicated Fullscreen Shareable 360° VR Viewer (tanpa navbar/footer website) */}
                    <Route path="/tour/:slug" element={<DedicatedTourPage />} />

                    {/* Admin Panel CMS — 1-to-1 Vercel 8-Module Structure */}
                    <Route path="/admin/login" element={<LoginPage />} />
                    <Route path="/admin" element={<AdminLayout />}>
                        <Route index element={<DashboardPage />} />
                        <Route path="inquiries" element={<InquiriesAdminPage />} />
                        <Route path="hero" element={<HeroBerandaAdminPage />} />
                        <Route path="units" element={<UnitsAndTourAdminPage initialTab="units" />} />
                        <Route path="gallery" element={<GalleryAdminPage />} />
                        <Route path="articles" element={<ArticlesAdminPage />} />
                        <Route path="faqs" element={<FaqsAdminPage />} />
                        <Route path="users" element={<UsersAdminPage />} />
                        <Route path="settings" element={<SettingsHubAdminPage initialTab="profile" />} />

                        {/* Safe legacy routes mapped cleanly to unified hubs */}
                        <Route path="clusters" element={<UnitsAndTourAdminPage initialTab="clusters" />} />
                        <Route path="unit-types" element={<UnitsAndTourAdminPage initialTab="units" />} />
                        <Route path="virtual-tours" element={<UnitsAndTourAdminPage initialTab="tour360" />} />
                        <Route path="profile" element={<SettingsHubAdminPage initialTab="profile" />} />
                        <Route path="marketing-agents" element={<SettingsHubAdminPage initialTab="marketing" />} />
                        <Route path="map-points" element={<SettingsHubAdminPage initialTab="map" />} />
                        <Route path="facilities" element={<SettingsHubAdminPage initialTab="facilities" />} />
                        <Route path="track-record" element={<SettingsHubAdminPage initialTab="track" />} />
                    </Route>

                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </AuthProvider>
        </FeedbackProvider>
    );
}

export default App;

<?php

namespace Database\Seeders;

use App\Models\Faq;
use Illuminate\Database\Seeder;

class FaqSeeder extends Seeder
{
    public function run(): void
    {
        $faqs = [
            [
                'category' => 'Simulasi KPR',
                'question' => 'Bank apa saja yang bekerja sama untuk fasilitas KPR di Kemala Nawasena Residence?',
                'answer' => 'Kami bekerja sama dengan bank nasional terkemuka (BCA, Mandiri, BNI, dan CIMB Niaga) dengan program bunga fixed mulai 6,5% p.a. serta pendampingan penuh dari tim KPR kami hingga proses akad selesai.',
                'sort_order' => 1,
            ],
            [
                'category' => 'Simulasi KPR',
                'question' => 'Bagaimana status legalitas sertifikat dan izin bangunan setiap unit?',
                'answer' => 'Seluruh kavling telah memiliki Sertifikat Hak Milik (SHM) yang terpecah per unit serta Persetujuan Bangunan Gedung (PBG) resmi sehingga aman untuk transaksi tunai maupun KPR.',
                'sort_order' => 2,
            ],
            [
                'category' => 'Simulasi KPR',
                'question' => 'Berapa minimal uang muka (DP) dan pilihan tenor cicilan yang tersedia?',
                'answer' => 'Uang muka (DP) dapat dimulai dari 10% hingga 40% sesuai profil pembiayaan Anda, dengan pilihan tenor fleksibel 10, 15, hingga 20 tahun. Anda dapat langsung menghitung estimasinya pada Simulator KPR di halaman koleksi hunian.',
                'sort_order' => 3,
            ],
            [
                'category' => 'Booking Fee',
                'question' => 'Berapa besaran booking fee untuk mengunci pilihan kavling?',
                'answer' => 'Booking fee sebesar Rp 25.000.000 sudah termasuk pengurang harga jual (bukan biaya tambahan) dan mengunci kavling pilihan Anda selama 14 hari kerja untuk proses verifikasi administrasi.',
                'sort_order' => 4,
            ],
            [
                'category' => 'Booking Fee',
                'question' => 'Apakah tersedia skema pembayaran tunai bertahap langsung ke developer?',
                'answer' => 'Ya, kami menyediakan opsi Tunai Keras (Hard Cash) serta Tunai Bertahap 12x hingga 24x langsung ke PT Kemala Nawasena Propertindo dengan jadwal progres pembangunan yang transparan.',
                'sort_order' => 5,
            ],
            [
                'category' => 'Kunjungan Lokasi',
                'question' => 'Apakah saya bisa melakukan inspeksi ruangan lewat Tur 360° sebelum survei langsung?',
                'answer' => 'Tentu. Anda dapat langsung mencoba fitur Tur Virtual 360° di website ini untuk melihat proporsi Ruang Tamu, Dapur, Kamar Tidur Utama, hingga Teras Taman lengkap dengan denah orientasi ruangan.',
                'sort_order' => 6,
            ],
            [
                'category' => 'Kunjungan Lokasi',
                'question' => 'Bagaimana cara menjadwalkan Private Viewing di Marketing Gallery Salatiga?',
                'answer' => 'Isi formulir jadwal kunjungan di bagian Kontak atau klik tombol Konsultasi Cepat WhatsApp di sudut kanan bawah. Marketing Gallery kami buka setiap hari pukul 09.00 – 17.30 WIB di Jl. Bisma No.17, Dukuh, Sidomukti, Salatiga.',
                'sort_order' => 7,
            ],
        ];

        foreach ($faqs as $f) {
            Faq::updateOrCreate(
                ['question' => $f['question']],
                array_merge($f, ['is_published' => true])
            );
        }
    }
}

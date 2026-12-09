# Skema Database

## Sistem Informasi Penyewaan Peralatan Camping Berbasis Website dengan Manajemen Inventaris menggunakan QR-Code

|                         |                       |
| ----------------------- | --------------------- |
| **Versi**               | 0.1 (Draft)           |
| **Dibuat**              | 29 November 2026      |
| **Terakhir diperbarui** | 9 Desember 2026       |
| **Pembuat**             | Randie Syaeful Azahli |
| **Acuan**               | PRD versi 0.3 (Draft) |

---

## 1. Ringkasan

Skema ini memuat **14 tabel aplikasi** untuk memenuhi seluruh fitur P0 dan P1 pada PRD, ditambah tabel bawaan Laravel (bagian 5).

| Kelompok               | Tabel                                                            |
| ---------------------- | ---------------------------------------------------------------- |
| Pengguna               | `users`                                                          |
| Katalog dan inventaris | `categories`, `equipment`, `equipment_photos`, `equipment_units` |
| Booking                | `bookings`, `booking_items`, `cancellation_requests`             |
| Pembayaran dan jaminan | `down_payments`, `collaterals`, `booking_charges`                |
| Riwayat dan keuangan   | `unit_events`, `financial_records`                               |
| Ulasan                 | `reviews`                                                        |

Konvensi:

- Nama tabel dan kolom memakai bahasa Inggris `snake_case` mengikuti konvensi Laravel.
- Kolom status, tipe, dan kategori disimpan sebagai `string` dan dibatasi dengan PHP backed enum di aplikasi. Alasannya, mengubah nilai `ENUM` di database mengharuskan migration tambahan setiap kali nilai berubah.
- Nilai uang memakai `decimal(12,2)` (NFR-09), tidak pernah `float`.
- Seluruh `timestamps` adalah `created_at` dan `updated_at`. `created_at` pada `bookings` adalah dasar aturan pembatalan 6 jam (BR-04).
- Relasi ke staf (`decided_by`, `received_by`, `created_by`, dan sejenisnya) selalu mengarah ke `users`. Relasi ini tidak digambar di diagram supaya tetap terbaca.

## 2. Diagram Relasi

```mermaid
erDiagram
    users ||--o{ bookings : "membuat"
    users ||--o{ reviews : "menulis"
    categories ||--o{ equipment : "mengelompokkan"
    equipment ||--o{ equipment_photos : "punya"
    equipment ||--o{ equipment_units : "punya"
    equipment ||--o{ booking_items : "disewa di"
    equipment ||--o{ reviews : "diulas"
    bookings ||--|{ booking_items : "berisi"
    bookings ||--o| down_payments : "punya"
    bookings ||--o| collaterals : "punya"
    bookings ||--o{ cancellation_requests : "diajukan"
    bookings ||--o{ booking_charges : "dikenai"
    bookings ||--o{ unit_events : "mencatat"
    bookings ||--o{ financial_records : "menghasilkan"
    booking_items ||--o| reviews : "diulas lewat"
    booking_items ||--o{ unit_events : "dipenuhi oleh"
    equipment_units ||--o{ unit_events : "tercatat di"
    equipment_units ||--o{ financial_records : "terkait"
    booking_charges ||--o| financial_records : "tercatat sebagai"
```

## 3. Definisi Tabel

Keterangan kolom **Null**: ✓ berarti boleh kosong.

### 3.1 `users`

Akun admin (super admin), staf (kasir, petugas gudang, pemilik/manager), dan penyewa dalam satu tabel. Setiap pengguna memiliki tepat satu peran (FR-12.2, BR-17).

| Kolom                       | Tipe                | Null | Keterangan                                                                             |
| --------------------------- | ------------------- | :--: | -------------------------------------------------------------------------------------- |
| `id`                        | bigint unsigned, PK |      |                                                                                        |
| `name`                      | string(255)         |      |                                                                                        |
| `email`                     | string(255), unik   |      |                                                                                        |
| `phone_number`              | string(20)          |  ✓   | Nomor telepon / WhatsApp. Wajib diisi untuk penyewa (FR-12.5), divalidasi di aplikasi  |
| `email_verified_at`         | timestamp           |  ✓   | Bawaan Fortify, aktif untuk verifikasi email akun                                      |
| `password`                  | string(255)         |      | Hash                                                                                   |
| `two_factor_secret`         | text                |  ✓   | Bawaan Fortify untuk autentikasi dua faktor (2FA)                                      |
| `two_factor_recovery_codes` | text                |  ✓   | Kode pemulihan 2FA bawaan Fortify                                                      |
| `two_factor_confirmed_at`   | timestamp           |  ✓   | Waktu konfirmasi 2FA bawaan Fortify                                                    |
| `role`                      | string(50), indeks  |      | `admin`, `cashier`, `warehouse_staff`, `owner_manager`, `customer`. Default `customer` |
| `is_active`                 | boolean             |      | Default `true`. Akun staf dinonaktifkan, bukan dihapus (FR-12.4)                       |
| `remember_token`            | string(100)         |  ✓   |                                                                                        |
| `created_at`, `updated_at`  | timestamp           |  ✓   |                                                                                        |

Mendukung: FR-11, FR-12.

### 3.2 `categories`

| Kolom                      | Tipe                | Null | Keterangan                                                                                                        |
| -------------------------- | ------------------- | :--: | ----------------------------------------------------------------------------------------------------------------- |
| `id`                       | bigint unsigned, PK |      |                                                                                                                   |
| `name`                     | string(255), unik   |      | Tenda, Carrier & Tas, Memasak, Pendakian, dan seterusnya (maks. 100 karakter di validasi request)                 |
| `slug`                     | string(255), unik   |      | Format kebab-case lowercase (`&` → `dan`), dapat digenerate otomatis dari `name` (maks. 120 karakter di validasi) |
| `description`              | text                |  ✓   | Deskripsi singkat kategori, opsional (maks. 500 karakter di validasi request)                                     |
| `icon`                     | string(255)         |  ✓   | Identifier ikon kategori untuk tampilan katalog/UI, opsional (`a-z0-9-`, maks. 50 karakter di validasi request)   |
| `created_at`, `updated_at` | timestamp           |  ✓   |                                                                                                                   |

Catatan penghapusan: kategori yang masih direferensikan oleh data `equipment` (baik aktif maupun yang sudah di-soft-delete) hanya dapat dihapus setelah seluruh referensi `equipment.category_id` dipindahkan ke kategori pengganti secara atomik (_reassign on delete_, bagian 4.7, BR-18).

Mendukung: FR-01.4, FR-06.6.

### 3.3 `equipment`

Jenis atau model alat yang tampil di katalog dan dikelola pada halaman **Daftar Alat**, misalnya "Tenda Dome 4 Orang". Unit fisiknya ada di `equipment_units`.

| Kolom                      | Tipe                 | Null | Keterangan                                                                                                                                                                    |
| -------------------------- | -------------------- | :--: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                       | bigint unsigned, PK  |      |                                                                                                                                                                               |
| `category_id`              | FK → `categories.id` |      | Wajib terisi (`NOT NULL`, tanpa cascade). Dipindahkan ke kategori pengganti sebelum kategori asal dihapus (BR-18)                                                             |
| `name`                     | string(255), indeks  |      | Dipakai untuk pencarian (FR-01.3) (panjang dibatasi di validasi)                                                                                                              |
| `slug`                     | string(255), unik    |      | Panjang karakter dibatasi di validasi request                                                                                                                                 |
| `description`              | text                 |  ✓   |                                                                                                                                                                               |
| `specifications`           | text                 |  ✓   |                                                                                                                                                                               |
| `capacity`                 | string(50)           |  ✓   | Contoh: "4 orang"                                                                                                                                                             |
| `price_per_day`            | decimal(12,2)        |      | Harga sewa per hari                                                                                                                                                           |
| `is_active`                | boolean              |      | Default `true`. `false` menyembunyikan alat dari katalog                                                                                                                      |
| `created_at`, `updated_at` | timestamp            |  ✓   |                                                                                                                                                                               |
| `deleted_at`               | timestamp            |  ✓   | Soft delete, karena alat bisa sudah ada di booking lama atau log inventaris. Diblokir selama masih memiliki unit aktif berstatus `rented` atau `maintenance` (FR-06.1, BR-20) |

Mendukung: FR-01, FR-06.1, FR-06.6.

### 3.4 `equipment_photos`

| Kolom                      | Tipe                         | Null | Keterangan                                          |
| -------------------------- | ---------------------------- | :--: | --------------------------------------------------- |
| `id`                       | bigint unsigned, PK          |      |                                                     |
| `equipment_id`             | FK → `equipment.id`, cascade |      |                                                     |
| `path`                     | string(255)                  |      | Lokasi berkas di storage                            |
| `original_name`            | string(255)                  |  ✓   | Nama berkas asli saat diunggah                      |
| `file_size`                | int unsigned                 |  ✓   | Ukuran berkas dalam byte                            |
| `placeholder_data_url`     | text                         |  ✓   | Data URL gambar LQIP (blur-up placeholder) untuk UI |
| `sort_order`               | smallint unsigned            |      | Default 0                                           |
| `is_primary`               | boolean                      |      | Foto utama untuk kartu katalog                      |
| `created_at`, `updated_at` | timestamp                    |  ✓   |                                                     |

Mendukung: FR-01.5, FR-06.4.

### 3.5 `equipment_units`

Unit fisik yang dikelola secara terpusat lintas seluruh alat pada halaman **Unit Fisik** maupun melalui tab unit di halaman detail tiap alat. Setiap unit punya kode unik yang sekaligus menjadi isi QR-Code.

| Kolom                      | Tipe                | Null | Keterangan                                                                                                                                                                    |
| -------------------------- | ------------------- | :--: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                       | bigint unsigned, PK |      |                                                                                                                                                                               |
| `equipment_id`             | FK → `equipment.id` |      |                                                                                                                                                                               |
| `unit_code`                | string(255), unik   |      | Contoh: `TENT-MSR-001`. Stabil karena dicetak di QR (FR-07.3) (panjang dibatasi di validasi)                                                                                  |
| `status`                   | string(50), indeks  |      | `available`, `rented`, `maintenance`, `inactive`. Default `available`. Unit `maintenance` (diservis) dan `inactive` (nonaktif, mis. hilang/rusak berat) keluar dari stok siap |
| `unit_condition`           | string(50)          |      | `good`, `minor_damage`, `major_damage`. Default `good` (panjang boleh dibatasi di validasi)                                                                                   |
| `purchase_price`           | decimal(12,2)       |  ✓   | FR-13.9                                                                                                                                                                       |
| `notes`                    | text                |  ✓   |                                                                                                                                                                               |
| `created_at`, `updated_at` | timestamp           |  ✓   |                                                                                                                                                                               |
| `deleted_at`               | timestamp           |  ✓   | Soft delete (arsip permanen / `retired`). Diblokir saat status unit `rented` atau `maintenance` (BR-20)                                                                       |

Catatan: kolom kondisi bernama `unit_condition` karena `condition` adalah kata yang dicadangkan di MySQL.

Mendukung: FR-06.2, FR-06.3, FR-06.5, FR-07, FR-13.9.

### 3.6 `bookings`

| Kolom                      | Tipe                | Null | Keterangan                                                                                                            |
| -------------------------- | ------------------- | :--: | --------------------------------------------------------------------------------------------------------------------- |
| `id`                       | bigint unsigned, PK |      |                                                                                                                       |
| `invoice_no`               | string(30), unik    |      | Contoh: `INV-20261128-0001` (FR-03.1)                                                                                 |
| `user_id`                  | FK → `users.id`     |      | Penyewa                                                                                                               |
| `start_date`               | date                |      |                                                                                                                       |
| `end_date`                 | date                |      |                                                                                                                       |
| `total_price`              | decimal(12,2)       |      | Total biaya sewa saat booking dibuat                                                                                  |
| `status`                   | string(20), indeks  |      | `pending`, `accepted`, `active`, `returned`, `cancelled`, `cancel_requested`, `rejected`, `expired` (bagian 11.4 PRD) |
| `payment_status`           | string(20)          |      | `unsettled`, `settled`. Ini status pelunasan (FR-04.5)                                                                |
| `expires_at`               | timestamp, indeks   |      | `created_at` + 7 x 24 jam. Dipakai job untuk menandai `expired` (BR-03)                                               |
| `decided_by`               | FK → `users.id`     |  ✓   | Kasir yang menerima atau menolak                                                                                      |
| `decided_at`               | timestamp           |  ✓   |                                                                                                                       |
| `rejection_reason`         | text                |  ✓   |                                                                                                                       |
| `handed_over_at`           | timestamp           |  ✓   | Serah terima selesai                                                                                                  |
| `returned_at`              | timestamp           |  ✓   | Semua unit kembali                                                                                                    |
| `settled_at`               | timestamp           |  ✓   | Pelunasan dikonfirmasi                                                                                                |
| `settled_by`               | FK → `users.id`     |  ✓   |                                                                                                                       |
| `notes`                    | text                |  ✓   |                                                                                                                       |
| `created_at`, `updated_at` | timestamp           |  ✓   | `created_at` adalah dasar batas pembatalan 6 jam (BR-04)                                                              |

Mendukung: FR-02, FR-03, FR-05, FR-11.

### 3.7 `booking_items`

Alat yang dipesan dalam satu booking. Booking dibuat per jenis alat dengan jumlah tertentu. Unit fisik baru ditetapkan saat serah terima lewat `unit_events`.

| Kolom                      | Tipe                        | Null | Keterangan                                                                   |
| -------------------------- | --------------------------- | :--: | ---------------------------------------------------------------------------- |
| `id`                       | bigint unsigned, PK         |      |                                                                              |
| `booking_id`               | FK → `bookings.id`, cascade |      |                                                                              |
| `equipment_id`             | FK → `equipment.id`         |      |                                                                              |
| `quantity`                 | smallint unsigned           |      | Harus lebih dari 0                                                           |
| `price_per_day`            | decimal(12,2)               |      | Salinan harga saat booking, agar perubahan harga tidak mengubah booking lama |
| `created_at`, `updated_at` | timestamp                   |  ✓   |                                                                              |

Unik: (`booking_id`, `equipment_id`).

Mendukung: FR-02.2, FR-02.4.

### 3.8 `cancellation_requests`

Pengajuan pembatalan setelah batas 6 jam (BR-04). Tabel ini menyimpan alasan, status sebelum pengajuan (supaya booking bisa dikembalikan jika pengajuan ditolak), dan keputusan kasir.

| Kolom                      | Tipe                        | Null | Keterangan                                        |
| -------------------------- | --------------------------- | :--: | ------------------------------------------------- |
| `id`                       | bigint unsigned, PK         |      |                                                   |
| `booking_id`               | FK → `bookings.id`, cascade |      |                                                   |
| `reason`                   | text                        |      |                                                   |
| `previous_status`          | string(20)                  |      | Status booking sebelum menjadi `cancel_requested` |
| `status`                   | string(20)                  |      | `pending`, `approved`, `rejected`                 |
| `decided_by`               | FK → `users.id`             |  ✓   |                                                   |
| `decided_at`               | timestamp                   |  ✓   |                                                   |
| `decision_note`            | text                        |  ✓   |                                                   |
| `created_at`, `updated_at` | timestamp                   |  ✓   | `created_at` adalah waktu pengajuan               |

Mendukung: FR-02.8.

### 3.9 `down_payments`

DP sebesar 50% dari total sewa (BR-07). Satu booking punya satu DP.

| Kolom                      | Tipe                              | Null | Keterangan                                                |
| -------------------------- | --------------------------------- | :--: | --------------------------------------------------------- |
| `id`                       | bigint unsigned, PK               |      |                                                           |
| `booking_id`               | FK → `bookings.id`, cascade, unik |      |                                                           |
| `amount`                   | decimal(12,2)                     |      | Dihitung otomatis saat booking dibuat (FR-04.8)           |
| `status`                   | string(25)                        |      | `unpaid`, `pending_verification`, `confirmed`, `refunded` |
| `proof_path`               | string(255)                       |  ✓   | Bukti pembayaran yang diunggah penyewa (FR-04.7)          |
| `proof_uploaded_at`        | timestamp                         |  ✓   |                                                           |
| `confirmed_by`             | FK → `users.id`                   |  ✓   | Kasir                                                     |
| `confirmed_at`             | timestamp                         |  ✓   |                                                           |
| `refunded_at`              | timestamp                         |  ✓   | Dipakai jika DP dikembalikan (lihat bagian 7)             |
| `created_at`, `updated_at` | timestamp                         |  ✓   |                                                           |

Mendukung: FR-04.1 sampai FR-04.8.

### 3.10 `collaterals`

Jaminan KTP. Sistem hanya mencatat status, tanpa foto atau nomor KTP (BR-10).

| Kolom                      | Tipe                              | Null | Keterangan             |
| -------------------------- | --------------------------------- | :--: | ---------------------- |
| `id`                       | bigint unsigned, PK               |      |                        |
| `booking_id`               | FK → `bookings.id`, cascade, unik |      |                        |
| `type`                     | string(20)                        |      | Default `ktp`          |
| `status`                   | string(20)                        |      | `received`, `returned` |
| `received_at`              | timestamp                         |      |                        |
| `received_by`              | FK → `users.id`                   |      | Kasir                  |
| `returned_at`              | timestamp                         |  ✓   |                        |
| `returned_by`              | FK → `users.id`                   |  ✓   | Kasir                  |
| `created_at`, `updated_at` | timestamp                         |  ✓   |                        |

Baris dibuat saat KTP diterima, sebelum serah terima. Kolom `type` dipertahankan agar jenis jaminan lain mudah ditambahkan nanti.

Mendukung: FR-08.7, FR-08.8.

### 3.11 `booking_charges`

Biaya tambahan di luar pelunasan: denda keterlambatan dan ganti rugi kerusakan (BR-09). Tabel ini memungkinkan biaya yang belum dibayar tetap terlihat (masalah P15), dan menjadi dasar rincian invoice akhir (FR-03.4).

| Kolom                      | Tipe                        | Null | Keterangan                          |
| -------------------------- | --------------------------- | :--: | ----------------------------------- |
| `id`                       | bigint unsigned, PK         |      |                                     |
| `booking_id`               | FK → `bookings.id`, cascade |      |                                     |
| `type`                     | string(30)                  |      | `late_fee`, `damage_compensation`   |
| `amount`                   | decimal(12,2)               |      | Diinput kasir                       |
| `description`              | text                        |  ✓   |                                     |
| `equipment_unit_id`        | FK → `equipment_units.id`   |  ✓   | Unit yang rusak, bila relevan       |
| `created_by`               | FK → `users.id`             |      | Kasir                               |
| `paid_at`                  | timestamp                   |  ✓   | Kosong berarti belum dibayar        |
| `financial_record_id`      | FK → `financial_records.id` |  ✓   | Terisi saat pembayaran dikonfirmasi |
| `created_at`, `updated_at` | timestamp                   |  ✓   |                                     |

Mendukung: FR-13.2, FR-03.4.

### 3.12 `unit_events`

Buku besar keluar-masuk dan riwayat siklus hidup per unit (_append-only ledger_ — hanya ditambah, tidak pernah diubah). Mencatat seluruh aktivitas keluar-masuk gudang (stok masuk, kirim/selesai perawatan, nonaktifkan/aktifkan unit, arsip unit, audit kondisi) maupun serah terima dan pengembalian sewa (FR-06, FR-08.5, FR-09.1).

| Kolom               | Tipe                      | Null | Keterangan                                                                                                                                                                                                                                                                              |
| ------------------- | ------------------------- | :--: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                | bigint unsigned, PK       |      |                                                                                                                                                                                                                                                                                         |
| `equipment_unit_id` | FK → `equipment_units.id` |      |                                                                                                                                                                                                                                                                                         |
| `booking_id`        | FK → `bookings.id`        |  ✓   | Terisi hanya untuk event sewa (`handover`, `return`)                                                                                                                                                                                                                                    |
| `booking_item_id`   | FK → `booking_items.id`   |  ✓   | Item booking yang dipenuhi unit ini untuk event sewa                                                                                                                                                                                                                                    |
| `type`              | string(30)                |      | `stock_in`, `maintenance_out`, `maintenance_in`, `deactivated`, `reactivated`, `retired`, `condition_updated`, `handover`, `return`                                                                                                                                                     |
| `direction`         | string(15)                |      | Kelompok aktivitas: `in` (masuk: stok baru, pengembalian sewa, selesai perawatan), `out` (keluar: serah terima sewa, keluar perawatan, arsip unit), `status` (nonaktifkan/aktifkan unit), `audit` (pembaruan kondisi). Diderivasi otomatis dari `type` untuk filter dan statistik cepat |
| `unit_condition`    | string(50)                |  ✓   | Snapshot kondisi unit saat kejadian (`good`, `minor_damage`, `major_damage`) (FR-09.2)                                                                                                                                                                                                  |
| `notes`             | text                      |  ✓   | Alasan mutasi, detail servis/perawatan, atau catatan pengecekan kondisi                                                                                                                                                                                                                 |
| `staff_id`          | FK → `users.id`           |      | Staf/pengelola yang mencatat aksi                                                                                                                                                                                                                                                       |
| `created_at`        | timestamp, indeks         |      | Waktu kejadian. Tidak ada `updated_at`                                                                                                                                                                                                                                                  |

Mendukung: FR-06.5, FR-08, FR-09.

### 3.13 `financial_records`

Semua uang masuk dan keluar dalam satu tabel (BR-11, BR-12, BR-13).

| Kolom                      | Tipe                      | Null | Keterangan                                                                                                                       |
| -------------------------- | ------------------------- | :--: | -------------------------------------------------------------------------------------------------------------------------------- |
| `id`                       | bigint unsigned, PK       |      |                                                                                                                                  |
| `type`                     | string(10), indeks        |      | `income`, `expense`                                                                                                              |
| `category`                 | string(30)                |      | Pemasukan: `rental`, `late_fee`, `damage_compensation`. Pengeluaran: `maintenance`, `equipment_purchase`, `operational`, `other` |
| `amount`                   | decimal(12,2)             |      | Selalu positif. Arah ditentukan `type`                                                                                           |
| `transaction_date`         | date, indeks              |      |                                                                                                                                  |
| `description`              | text                      |  ✓   |                                                                                                                                  |
| `booking_id`               | FK → `bookings.id`        |  ✓   | Terisi untuk pemasukan dari booking                                                                                              |
| `equipment_unit_id`        | FK → `equipment_units.id` |  ✓   | Untuk pengeluaran perawatan per unit (FR-13.7)                                                                                   |
| `is_automatic`             | boolean                   |      | `true` untuk pemasukan yang dibuat sistem. Hanya yang `false` yang dapat diubah atau dihapus manual                              |
| `created_by`               | FK → `users.id`           |      | Staf yang mengonfirmasi atau menginput                                                                                           |
| `created_at`, `updated_at` | timestamp                 |  ✓   |                                                                                                                                  |
| `deleted_at`               | timestamp                 |  ✓   | Soft delete agar jejak keuangan tidak hilang                                                                                     |

Mendukung: FR-10.1, FR-13.

### 3.14 `reviews`

| Kolom                      | Tipe                          | Null | Keterangan                                                                        |
| -------------------------- | ----------------------------- | :--: | --------------------------------------------------------------------------------- |
| `id`                       | bigint unsigned, PK           |      |                                                                                   |
| `booking_item_id`          | FK → `booking_items.id`, unik |      | Menjamin satu ulasan per alat per booking (BR-15)                                 |
| `equipment_id`             | FK → `equipment.id`, indeks   |      | Disimpan langsung agar rating per alat mudah dihitung                             |
| `user_id`                  | FK → `users.id`               |      |                                                                                   |
| `rating`                   | tinyint unsigned              |      | 1 sampai 5, divalidasi di aplikasi                                                |
| `comment`                  | text                          |  ✓   |                                                                                   |
| `is_hidden`                | boolean                       |      | Default `false`. Ulasan tersembunyi tidak dihitung dalam rating rata-rata (BR-16) |
| `created_at`, `updated_at` | timestamp                     |  ✓   |                                                                                   |

Mendukung: FR-14, FR-15.5.

## 4. Indeks dan Aturan Data

### 4.1 Indeks tambahan

| Tabel                   | Indeks                                             | Alasan                                                                                                          |
| ----------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `equipment`             | (`deleted_at`, `is_active`, `name`)                | Daftar alat aktif, pencarian/pengurutan katalog, dan ringkasan kesiapan katalog di dasbor gudang                |
| `equipment_units`       | (`equipment_id`, `deleted_at`, `status`)           | Agregasi stok per alat, perhitungan `can_delete` (BR-20), dan daftar unit pada halaman detail alat              |
| `equipment_photos`      | (`equipment_id`, `is_primary`, `sort_order`, `id`) | Pengambilan foto utama (`primary_photo`) dan pengurutan galeri foto alat                                        |
| `bookings`              | (`status`, `start_date`, `end_date`)               | Cek ketersediaan dan filter pesanan                                                                             |
| `bookings`              | (`status`, `expires_at`)                           | Job kedaluwarsa                                                                                                 |
| `bookings`              | (`user_id`, `created_at`)                          | Riwayat penyewa                                                                                                 |
| `booking_items`         | `equipment_id`                                     | Cek ketersediaan dan alat terlaris                                                                              |
| `cancellation_requests` | (`booking_id`, `status`)                           | Cek pengajuan pembatalan aktif per booking                                                                      |
| `unit_events`           | (`equipment_unit_id`, `created_at`)                | Riwayat per unit                                                                                                |
| `unit_events`           | (`direction`, `created_at`)                        | Filter kelompok aktivitas (`masuk`/`keluar`/`status`/`audit`) dan ringkasan bulanan pada halaman Log Inventaris |
| `unit_events`           | (`type`, `created_at`)                             | Filter jenis aktivitas mutasi dan riwayat sewa                                                                  |
| `unit_events`           | `created_at`                                       | Urutan log terbaru secara global dan filter rentang waktu                                                       |
| `unit_events`           | (`booking_item_id`, `type`)                        | Menghitung sisa unit yang belum diserahkan                                                                      |
| `financial_records`     | (`type`, `transaction_date`)                       | Laporan bulanan                                                                                                 |
| `reviews`               | (`equipment_id`, `is_hidden`)                      | Rating rata-rata                                                                                                |

### 4.2 Ketersediaan dan pencegahan dobel booking

Booking dibuat per jenis alat dengan jumlah tertentu, jadi dobel booking tidak bisa dicegah dengan satu constraint `UNIQUE`. Aturannya:

- Stok sebuah alat pada rentang tanggal = jumlah `equipment_units` yang `status NOT IN ('maintenance', 'inactive')` dan tidak di-soft-delete, dikurangi total `booking_items.quantity` dari booking yang masih mengunci alat pada rentang yang beririsan.
- Status yang mengunci alat: `pending`, `accepted`, `active`, `cancel_requested`. Status `cancelled`, `rejected`, `expired`, dan `returned` melepas kunci (BR-02).
- Dua rentang beririsan jika `start_date <= :end` dan `end_date >= :start`.
- Booking `active` yang sudah melewati `end_date` tetap dianggap mengunci sampai alat dikembalikan.
- Saat membuat booking, jalankan seluruh pengecekan dan penyimpanan dalam satu `DB::transaction` dengan `lockForUpdate()` pada baris `equipment` yang terlibat (urutkan berdasarkan `id` untuk menghindari deadlock). Dengan begitu dua permintaan yang hampir bersamaan diproses bergantian (NFR-01, FR-02.5).

### 4.3 Kedaluwarsa dan pembatalan

- Job terjadwal (Laravel scheduler) menandai `expired` pada booking `pending` dengan `expires_at` yang sudah lewat (BR-03, FR-02.9).
- Pembatalan mandiri diizinkan jika `now() <= created_at + 6 jam`. Setelahnya penyewa hanya bisa membuat baris di `cancellation_requests` dan status booking menjadi `cancel_requested` (BR-04).

### 4.4 Serah terima dan pengembalian

Saat kasir (atau pemilik/manager) memindai QR, aplikasi memeriksa dalam satu transaksi:

- **Serah terima:** booking berstatus `accepted` atau `active`, `collaterals.status = received` (BR-06, BR-10), unit berstatus `available`, `equipment_id` unit sama dengan salah satu `booking_items`, dan jumlah `handover` pada item itu masih di bawah `quantity` (FR-08.6, FR-08.7). Lalu buat `unit_events`, ubah `equipment_units.status` menjadi `rented`. Booking menjadi `active` begitu unit pertama diserahkan.
- **Pengembalian:** unit berstatus `rented` dan punya `handover` terakhir tanpa `return`. Buat `unit_events` dengan kondisi, ubah status unit menjadi `available`, dan perbarui `unit_condition`. Booking menjadi `returned` setelah semua unit kembali, dan `returned_at` terisi.

### 4.5 Kapan baris `financial_records` dibuat

| Kejadian                                             | Baris yang dibuat                                                                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Kasir mengonfirmasi DP                               | `income`, kategori `rental`, sebesar `down_payments.amount`                                                              |
| Kasir mengonfirmasi pelunasan                        | `income`, kategori `rental`, sebesar `total_price` dikurangi DP. `bookings.payment_status` menjadi `settled`             |
| Kasir mengonfirmasi pembayaran denda atau ganti rugi | `income`, kategori `late_fee` atau `damage_compensation`, lalu `booking_charges.paid_at` dan `financial_record_id` diisi |
| Pemilik/manager mencatat pengeluaran                 | `expense`, `is_automatic = false`                                                                                        |

Semua pembuatan baris keuangan terjadi dalam transaksi yang sama dengan perubahan status asalnya.

### 4.6 Laporan

- **Pendapatan dan surplus/defisit:** jumlahkan `financial_records` per `transaction_date`, dikelompokkan menurut `type` dan `category` (FR-10.1, FR-13.5).
- **Alat terlaris:** jumlahkan `booking_items.quantity` pada booking berstatus `returned` per `equipment_id` (FR-10.2, BR-13).
- **Total DP dari booking yang belum dikembalikan:** jumlahkan `down_payments.amount` yang `confirmed` pada booking selain `returned`, `cancelled`, `rejected`, dan `expired` (FR-13.6).
- **Biaya dan pendapatan per unit:** `financial_records` dikelompokkan menurut `equipment_unit_id`. Pendapatan sewa per unit dihitung dari booking yang unitnya tercatat di `unit_events` (FR-13.8).
- **Rating rata-rata:** rata-rata `reviews.rating` yang `is_hidden = false` per `equipment_id` (FR-14.5, BR-16).
- **Keterlambatan:** tidak ada kolom khusus. Booking terlambat jika `returned_at` melewati `end_date`, atau `active` dengan `end_date` yang sudah lewat. Hasilnya dipakai kasir untuk mengisi `booking_charges`.

### 4.7 Integritas penghapusan kategori (_Reassign on Delete_)

- Kolom `equipment.category_id` dipertahankan `NOT NULL` dengan foreign key ke `categories.id` (`ON DELETE NO ACTION` / `RESTRICT`), sehingga setiap jenis alat selalu memiliki kategori yang valid (BR-18).
- Karena `equipment` menggunakan soft delete (`deleted_at`), pengecekan keterkaitan kategori mencakup seluruh baris `equipment` baik aktif maupun yang sudah diarsipkan (`withTrashed()`).
- Jika kategori tidak direferensikan oleh alat mana pun (aktif maupun arsip), baris `categories` dihapus langsung.
- Jika kategori masih direferensikan oleh satu atau lebih alat, aplikasi mewajibkan `replacement_category_id` yang valid dan berbeda dari kategori asal. Di dalam satu `DB::transaction`, keberadaan dan perbedaan kategori pengganti diverifikasi ulang (melempar error validasi dan membatalkan transaksi bila terjadi _race condition_), lalu seluruh baris `equipment` terkait (termasuk yang di-soft-delete) diperbarui `category_id`-nya ke kategori pengganti sebelum baris `categories` asal dihapus (FR-06.6, BR-18).
- Jika kategori yang masih direferensikan adalah satu-satunya kategori yang tersisa, penghapusan ditolak di sisi validasi server dan dinonaktifkan di antarmuka hingga kategori pengganti tersedia.

## 5. Tabel Bawaan Laravel

Tidak perlu dirancang ulang, cukup memakai migration bawaan Laravel dan paket autentikasi starter kit (Fortify dan Passkeys):

| Tabel                                | Kegunaan                                                                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `password_reset_tokens`              | Atur ulang kata sandi (FR-12.6)                                                                        |
| `passkeys`                           | Autentikasi passkey / WebAuthn bawaan Fortify dan `laravel/passkeys` (`user_id` → `users.id`, cascade) |
| `sessions`                           | Sesi login (driver sesi `database`)                                                                    |
| `cache`, `cache_locks`               | Cache aplikasi dan lock (driver cache `database`)                                                      |
| `jobs`, `job_batches`, `failed_jobs` | Antrean pekerjaan, batch, dan job gagal (driver queue `database`)                                      |
| `migrations`                         | Riwayat migration                                                                                      |

## 6. Catatan Desain

Keputusan perancangan yang perlu diketahui saat membaca atau mengubah skema ini.

1. **`equipment_photos` ditambahkan.** Galeri foto (FR-01.5) membutuhkan lebih dari satu foto per alat.
2. **`qr_payload` tidak dibuat.** Isi QR cukup `unit_code`, yang sudah unik dan stabil. Kolom ini baru perlu jika QR harus membawa payload bertanda tangan.
3. **`booking_items` tanpa `unit_id`.** Satu item bisa berjumlah lebih dari satu, jadi satu kolom `unit_id` tidak cukup. Unit yang dipakai dilacak lewat `unit_events` (yang diberi kolom `booking_item_id`).
4. **`cancellation_requests` ditambahkan** untuk FR-02.8, supaya alasan, status sebelumnya, dan keputusan tersimpan.
5. **`booking_charges` ditambahkan** supaya denda dan ganti rugi yang belum dibayar tetap tercatat (P15) dan invoice akhir bisa dirinci (FR-03.4).
6. **Status nonaktif disatukan di `equipment_units.status` (`inactive`), tanpa kolom `is_active` terpisah.** Karena keempat status siklus hidup unit (`available`, `rented`, `maintenance`, `inactive`) bersifat saling eksklusif, penyatuan ini mencegah kombinasi status yang bertentangan (mis. `rented` sekaligus nonaktif) dan menyederhanakan perhitungan stok. Baik unit satuan maupun jenis/model alat (`equipment`) tidak dapat diarsipkan (`deleted_at`) selama masih memiliki unit aktif berstatus `rented` atau `maintenance` sebelum proses sewa atau perawatannya diselesaikan (BR-20).
7. **`bookings.expires_at` ditambahkan** agar job kedaluwarsa cukup membandingkan satu kolom berindeks.
8. **Tidak ada tabel `payments` terpisah.** Pembayaran DP, pelunasan, dan denda terwakili oleh `down_payments`, `bookings.payment_status`, `booking_charges`, dan `financial_records`.
9. **Nilai `unit_condition` (`good`, `minor_damage`, `major_damage`) adalah asumsi.** Daftar nilai kondisi belum ditetapkan di PRD.
10. **`unit_events` disatukan sebagai _append-only ledger_ untuk seluruh keluar-masuk inventaris dan sewa.** Daripada memisahkan tabel mutasi gudang dan tabel serah terima sewa, semua siklus hidup unit (`stock_in`, `maintenance_out`, `maintenance_in`, `deactivated`, `reactivated`, `retired`, `condition_updated`, `handover`, `return`) dicatat di satu tabel kronologis dengan kolom `direction` (`in`, `out`, `status`, `audit`), sehingga unit dalam perawatan (`maintenance`) maupun nonaktif (`inactive`) otomatis keluar dari ketersediaan sewa sambil tetap mempertahankan jejak riwayatnya. Kolom relasi `booking_id` dan `booking_item_id` bersifat nullable dan ditambahkan bersama migration modul booking.
11. **`equipment.category_id` tetap `NOT NULL` tanpa `ON DELETE SET NULL` atau `CASCADE`.** Untuk mencegah alat kehilangan kategori maupun terhapus tidak sengaja saat kategori dihapus, penghapusan kategori yang masih direferensikan alat (termasuk yang sudah di-soft-delete) menggunakan pola _reassign on delete_ secara atomik dalam transaksi (bagian 4.7, BR-18).

## 7. Hal yang Bergantung pada Open Questions

| Open Question                       | Dampak pada skema                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Penentuan unit saat booking      | Skema mengasumsikan unit ditetapkan saat serah terima (lewat `unit_events`). Jika unit harus dipilih saat booking, `booking_items` perlu relasi ke unit                                                                                                                                                                                                                                                      |
| 2. Tarif denda dan ganti rugi       | `booking_charges.amount` diinput manual oleh kasir. Jika nanti memakai daftar harga per alat, perlu kolom atau tabel tarif                                                                                                                                                                                                                                                                                   |
| 3. Pembatalan dan perubahan booking | Pengembalian DP baru terwakili oleh status `down_payments.refunded`. Pengeluaran akibat refund belum punya kategori di `financial_records`. Perubahan booking (tanggal atau alat) belum dimodelkan                                                                                                                                                                                                           |
| 4. Keterlambatan                    | Tidak ada status atau kolom khusus, keterlambatan dihitung dari tanggal (bagian 4.6)                                                                                                                                                                                                                                                                                                                         |
| 6. Hak akses per peran              | Cukup satu kolom `users.role`. Matriks akses diterapkan di aplikasi, bukan di database. Peran `admin` berlaku sebagai super admin; pemisahan kasir (pesanan, pelanggan, pembayaran, KTP, scan QR serah terima/pengembalian) dan petugas gudang (khusus inventaris & log gudang) sudah ditetapkan di PRD bagian 6.12; hak akses dinamis per pengguna ditunda, jadi tidak ada tabel `roles` atau `permissions` |
| 7. DP pada booking kedaluwarsa      | Status DP tetap `pending_verification` atau `confirmed` pada booking `expired`. Penyelesaiannya menunggu keputusan                                                                                                                                                                                                                                                                                           |

Beranda (landing page) tidak membutuhkan tabel karena isi profil usaha statis di MVP.

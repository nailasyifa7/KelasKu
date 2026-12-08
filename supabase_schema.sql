-- ============================================================================
-- KelasKu — Skema Database Supabase, Relasi, Indeks, Trigger, RPC, & RLS
-- Jalankan seluruh skrip ini di Supabase Dashboard -> SQL Editor
-- ============================================================================

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. TABEL UTAMA (12 Tabel Inti + 1 Tabel Progres Materi)
-- ============================================================================

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  avatar_url text default '',
  role text not null default 'student' check (role in ('student', 'teacher')),
  created_at timestamptz not null default now()
);

-- 2. classes
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  class_name text not null,
  description text not null default '',
  class_code text not null unique,
  icon text not null default '⌘',
  color text not null default '#fce1ed',
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 3. class_members
create table if not exists public.class_members (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (class_id, student_id)
);

-- 4. materials
create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  title text not null,
  description text not null default '',
  content text not null default '',
  summary text not null default '',
  file_name text not null default 'Modul_Materi.pdf',
  estimated_time text not null default '6 menit baca',
  icon text not null default '✦',
  color text not null default '#fce1ed',
  chapters jsonb not null default '[]'::jsonb,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Tambahan untuk persistensi tombol "Tandai Materi Selesai" di Supabase
create table if not exists public.material_progress (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  completed boolean not null default true,
  completed_at timestamptz not null default now(),
  unique (material_id, student_id)
);

-- 5. assignments
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  title text not null,
  description text not null default '',
  deadline timestamptz,
  status text not null default 'Wajib',
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 6. submissions
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  submission_content text not null,
  submitted_at timestamptz not null default now(),
  grade numeric(5,2),
  feedback text,
  unique (assignment_id, student_id)
);

-- 7. quizzes
create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  title text not null,
  quiz_type text not null default 'practice' check (quiz_type in ('initial', 'practice')),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 8. questions
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  material_id uuid references public.materials(id) on delete set null,
  question text not null,
  options jsonb not null,
  correct_answer integer not null check (correct_answer >= 0 and correct_answer <= 3),
  explanation text not null default '',
  created_at timestamptz not null default now()
);

-- 9. quiz_results
create table if not exists public.quiz_results (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  score integer not null check (score >= 0 and score <= 100),
  quiz_type text not null default 'practice' check (quiz_type in ('initial', 'practice')),
  total_correct integer not null default 0,
  total_questions integer not null default 0,
  topic_scores jsonb not null default '{}'::jsonb,
  completed_at timestamptz not null default now()
);

-- 10. consultations
create table if not exists public.consultations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  material_id uuid references public.materials(id) on delete set null,
  topic_name text not null default 'Umum',
  question text not null,
  answer text,
  status text not null default 'pending' check (status in ('pending', 'answered')),
  created_at timestamptz not null default now(),
  answered_at timestamptz
);

-- 11. announcements
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid references public.classes(id) on delete cascade,
  title text not null,
  content text not null,
  created_at timestamptz not null default now()
);

-- 12. feedback
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  content text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 2. INDEKS UNTUK PERFORMA QUERY
-- ============================================================================

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_email on public.profiles(email);
create index if not exists idx_classes_teacher_id on public.classes(teacher_id);
create index if not exists idx_classes_class_code on public.classes(class_code);
create index if not exists idx_class_members_class_id on public.class_members(class_id);
create index if not exists idx_class_members_student_id on public.class_members(student_id);
create index if not exists idx_materials_class_id on public.materials(class_id);
create index if not exists idx_materials_teacher_id on public.materials(teacher_id);
create index if not exists idx_material_progress_student_id on public.material_progress(student_id);
create index if not exists idx_assignments_class_id on public.assignments(class_id);
create index if not exists idx_submissions_assignment_id on public.submissions(assignment_id);
create index if not exists idx_submissions_student_id on public.submissions(student_id);
create index if not exists idx_quizzes_class_id on public.quizzes(class_id);
create index if not exists idx_questions_quiz_id on public.questions(quiz_id);
create index if not exists idx_questions_material_id on public.questions(material_id);
create index if not exists idx_quiz_results_quiz_id on public.quiz_results(quiz_id);
create index if not exists idx_quiz_results_student_id on public.quiz_results(student_id);
create index if not exists idx_consultations_student_id on public.consultations(student_id);
create index if not exists idx_consultations_teacher_id on public.consultations(teacher_id);
create index if not exists idx_announcements_teacher_id on public.announcements(teacher_id);
create index if not exists idx_announcements_class_id on public.announcements(class_id);
create index if not exists idx_feedback_student_id on public.feedback(student_id);
create index if not exists idx_feedback_teacher_id on public.feedback(teacher_id);

-- ============================================================================
-- 3. FUNGSI HELPER KEAMANAN & TRIGGER OTOMATIS
-- ============================================================================

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'teacher', false);
$$;

create or replace function public.is_student()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'student', false);
$$;

create or replace function public.is_enrolled_in_class(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.class_members
    where class_id = p_class_id and student_id = auth.uid()
  );
$$;

create or replace function public.owns_class(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.classes
    where id = p_class_id and teacher_id = auth.uid()
  );
$$;

-- Trigger otomatis membuat profil 'student' saat user baru registrasi lewat Google OAuth
-- Catatan: Pengguna baru TIDAK BISA otomatis menjadi 'teacher'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_avatar text;
begin
  v_name := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(coalesce(new.email, 'Pengguna'), '@', 1)
  );
  v_avatar := coalesce(
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'picture',
    ''
  );

  insert into public.profiles (id, full_name, email, avatar_url, role)
  values (new.id, v_name, coalesce(new.email, ''), v_avatar, 'student')
  on conflict (id) do update
    set email = excluded.email,
        avatar_url = case when coalesce(public.profiles.avatar_url, '') = '' then excluded.avatar_url else public.profiles.avatar_url end,
        full_name = case when coalesce(public.profiles.full_name, '') = '' then excluded.full_name else public.profiles.full_name end;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger mencegah pengguna mengganti role sendiri lewat browser/REST API
create or replace function public.prevent_self_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if current_setting('request.jwt.claim.role', true) = 'service_role'
       or current_setting('app.allow_role_change', true) = 'on'
       or current_user in ('postgres', 'supabase_admin') then
      return new;
    end if;
    raise exception 'Perubahan role tidak diizinkan langsung dari browser.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_self_role_change on public.profiles;
create trigger trg_prevent_self_role_change
  before update on public.profiles
  for each row execute function public.prevent_self_role_change();

-- Trigger mencegah pelajar mengubah nilai/feedback tugasnya sendiri
create or replace function public.protect_submission_grade()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_teacher() then
    if new.grade is distinct from old.grade or new.feedback is distinct from old.feedback then
      raise exception 'Hanya pengajar yang berwenang memberikan nilai dan feedback tugas.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_submission_grade on public.submissions;
create trigger trg_protect_submission_grade
  before update on public.submissions
  for each row execute function public.protect_submission_grade();

-- ============================================================================
-- 4. RPC AMAN (Penetapan Role, Gabung Kelas, Kuis Tanpa Kunci Jawaban)
-- ============================================================================

-- A. Penetapan role oleh pengajar yang berwenang
create or replace function public.set_user_role(target_user_id uuid, new_role text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated public.profiles;
begin
  if not public.is_teacher() then
    raise exception 'Akses ditolak: hanya pengajar yang berwenang menetapkan role.';
  end if;

  if new_role not in ('student', 'teacher') then
    raise exception 'Role tidak valid. Gunakan student atau teacher.';
  end if;

  if target_user_id = auth.uid() and new_role <> 'teacher' then
    raise exception 'Anda tidak dapat menurunkan role akun Anda sendiri.';
  end if;

  perform set_config('app.allow_role_change', 'on', true);

  update public.profiles
  set role = new_role
  where id = target_user_id
  returning * into v_updated;

  if not found then
    raise exception 'Pengguna tidak ditemukan.';
  end if;

  return to_jsonb(v_updated);
end;
$$;

-- B. Pelajar bergabung ke kelas menggunakan class_code
create or replace function public.join_class_by_code(p_class_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_class public.classes;
begin
  if auth.uid() is null then
    raise exception 'Harus login terlebih dahulu.';
  end if;

  if not public.is_student() then
    raise exception 'Hanya akun pelajar yang dapat bergabung ke kelas.';
  end if;

  select * into v_class
  from public.classes
  where upper(trim(class_code)) = upper(trim(p_class_code))
  limit 1;

  if not found then
    raise exception 'Kode kelas "%" tidak ditemukan. Periksa kembali kode dari pengajar Anda.', p_class_code;
  end if;

  insert into public.class_members (class_id, student_id)
  values (v_class.id, auth.uid())
  on conflict (class_id, student_id) do nothing;

  return to_jsonb(v_class);
end;
$$;

-- C. Pengajar mendaftarkan siswa ke kelas berdasarkan email
create or replace function public.enroll_student_by_email(p_class_id uuid, p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student public.profiles;
begin
  if not public.is_teacher() or not public.owns_class(p_class_id) then
    raise exception 'Anda tidak berwenang mengelola anggota kelas ini.';
  end if;

  select * into v_student
  from public.profiles
  where lower(trim(email)) = lower(trim(p_email))
    and role = 'student'
  limit 1;

  if not found then
    raise exception 'Akun pelajar dengan email "%" tidak ditemukan. Pastikan pelajar sudah login Google di KelasKu.', p_email;
  end if;

  insert into public.class_members (class_id, student_id)
  values (p_class_id, v_student.id)
  on conflict (class_id, student_id) do nothing;

  return to_jsonb(v_student);
end;
$$;

-- D. Ambil soal kuis untuk pelajar TANPA mengirim correct_answer & explanation
create or replace function public.get_quiz_questions_for_student(
  p_quiz_id uuid default null,
  p_material_id uuid default null
)
returns table (
  id uuid,
  quiz_id uuid,
  material_id uuid,
  question text,
  options jsonb
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Harus login terlebih dahulu.';
  end if;

  return query
  select
    qs.id,
    qs.quiz_id,
    qs.material_id,
    qs.question,
    qs.options
  from public.questions qs
  join public.quizzes qz on qz.id = qs.quiz_id
  where (p_quiz_id is null or qs.quiz_id = p_quiz_id)
    and (p_material_id is null or qs.material_id = p_material_id)
    and (
      public.is_enrolled_in_class(qz.class_id)
      or qz.teacher_id = auth.uid()
    )
  order by qs.created_at asc;
end;
$$;

-- E. Evaluasi jawaban kuis di server Supabase & simpan hasil ke quiz_results
create or replace function public.submit_quiz_attempt(
  p_quiz_id uuid,
  p_answers jsonb,
  p_quiz_type text default 'practice'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_quiz public.quizzes;
  v_total integer := 0;
  v_correct integer := 0;
  v_score integer := 0;
  v_q record;
  v_selected integer;
  v_is_correct boolean;
  v_topic_key text;
  v_topic_scores jsonb := '{}'::jsonb;
  v_topic_entry jsonb;
  v_reviews jsonb := '[]'::jsonb;
  v_result public.quiz_results;
  v_type text;
begin
  if auth.uid() is null then
    raise exception 'Harus login terlebih dahulu.';
  end if;

  select * into v_quiz from public.quizzes where id = p_quiz_id;
  if not found then
    raise exception 'Kuis tidak ditemukan.';
  end if;

  if not (public.is_enrolled_in_class(v_quiz.class_id) or v_quiz.teacher_id = auth.uid()) then
    raise exception 'Anda tidak terdaftar di kelas untuk kuis ini.';
  end if;

  v_type := case when p_quiz_type in ('initial', 'practice') then p_quiz_type else 'practice' end;

  for v_q in
    select qs.id, qs.material_id, qs.question, qs.options, qs.correct_answer, qs.explanation
    from public.questions qs
    where qs.quiz_id = p_quiz_id
      and (p_answers ? qs.id::text)
    order by qs.created_at asc
  loop
    v_total := v_total + 1;
    v_selected := (p_answers ->> v_q.id::text)::integer;
    v_is_correct := (v_selected = v_q.correct_answer);
    if v_is_correct then
      v_correct := v_correct + 1;
    end if;

    v_topic_key := coalesce(v_q.material_id::text, 'general');
    v_topic_entry := coalesce(v_topic_scores -> v_topic_key, jsonb_build_object('correct', 0, 'total', 0));
    v_topic_entry := jsonb_build_object(
      'correct', ((v_topic_entry ->> 'correct')::integer + case when v_is_correct then 1 else 0 end),
      'total', ((v_topic_entry ->> 'total')::integer + 1)
    );
    v_topic_scores := jsonb_set(v_topic_scores, array[v_topic_key], v_topic_entry, true);

    v_reviews := v_reviews || jsonb_build_array(
      jsonb_build_object(
        'question_id', v_q.id,
        'material_id', v_q.material_id,
        'question', v_q.question,
        'selected', v_selected,
        'correct_answer', v_q.correct_answer,
        'is_correct', v_is_correct,
        'explanation', v_q.explanation
      )
    );
  end loop;

  if v_total = 0 then
    raise exception 'Tidak ada jawaban soal yang valid untuk dievaluasi.';
  end if;

  v_score := round((v_correct::numeric / v_total::numeric) * 100)::integer;

  insert into public.quiz_results (
    quiz_id, student_id, score, quiz_type, total_correct, total_questions, topic_scores
  )
  values (
    p_quiz_id, auth.uid(), v_score, v_type, v_correct, v_total, v_topic_scores
  )
  returning * into v_result;

  return jsonb_build_object(
    'result', to_jsonb(v_result),
    'reviews', v_reviews
  );
end;
$$;

-- ============================================================================
-- 5. AKTIFKAN ROW LEVEL SECURITY (RLS) PADA SELURUH TABEL
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.materials enable row level security;
alter table public.material_progress enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.quizzes enable row level security;
alter table public.questions enable row level security;
alter table public.quiz_results enable row level security;
alter table public.consultations enable row level security;
alter table public.announcements enable row level security;
alter table public.feedback enable row level security;

-- ---- PROFILES ----
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or public.is_teacher()
    or role = 'teacher'
  );

drop policy if exists "profiles_insert_own_student" on public.profiles;
create policy "profiles_insert_own_student" on public.profiles
  for insert to authenticated
  with check (id = auth.uid() and role = 'student');

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---- CLASSES ----
drop policy if exists "classes_select" on public.classes;
create policy "classes_select" on public.classes
  for select to authenticated
  using (
    teacher_id = auth.uid()
    or public.is_enrolled_in_class(id)
  );

drop policy if exists "classes_insert_teacher" on public.classes;
create policy "classes_insert_teacher" on public.classes
  for insert to authenticated
  with check (public.is_teacher() and teacher_id = auth.uid());

drop policy if exists "classes_update_teacher" on public.classes;
create policy "classes_update_teacher" on public.classes
  for update to authenticated
  using (public.is_teacher() and teacher_id = auth.uid())
  with check (public.is_teacher() and teacher_id = auth.uid());

drop policy if exists "classes_delete_teacher" on public.classes;
create policy "classes_delete_teacher" on public.classes
  for delete to authenticated
  using (public.is_teacher() and teacher_id = auth.uid());

-- ---- CLASS MEMBERS ----
drop policy if exists "class_members_select" on public.class_members;
create policy "class_members_select" on public.class_members
  for select to authenticated
  using (
    student_id = auth.uid()
    or public.owns_class(class_id)
  );

drop policy if exists "class_members_insert_teacher" on public.class_members;
create policy "class_members_insert_teacher" on public.class_members
  for insert to authenticated
  with check (public.is_teacher() and public.owns_class(class_id));

drop policy if exists "class_members_delete" on public.class_members;
create policy "class_members_delete" on public.class_members
  for delete to authenticated
  using (
    student_id = auth.uid()
    or (public.is_teacher() and public.owns_class(class_id))
  );

-- ---- MATERIALS ----
drop policy if exists "materials_select" on public.materials;
create policy "materials_select" on public.materials
  for select to authenticated
  using (
    teacher_id = auth.uid()
    or public.is_enrolled_in_class(class_id)
  );

drop policy if exists "materials_insert_teacher" on public.materials;
create policy "materials_insert_teacher" on public.materials
  for insert to authenticated
  with check (public.is_teacher() and teacher_id = auth.uid() and public.owns_class(class_id));

drop policy if exists "materials_update_teacher" on public.materials;
create policy "materials_update_teacher" on public.materials
  for update to authenticated
  using (public.is_teacher() and teacher_id = auth.uid())
  with check (public.is_teacher() and teacher_id = auth.uid() and public.owns_class(class_id));

drop policy if exists "materials_delete_teacher" on public.materials;
create policy "materials_delete_teacher" on public.materials
  for delete to authenticated
  using (public.is_teacher() and teacher_id = auth.uid());

-- ---- MATERIAL PROGRESS ----
drop policy if exists "material_progress_select" on public.material_progress;
create policy "material_progress_select" on public.material_progress
  for select to authenticated
  using (
    student_id = auth.uid()
    or exists (
      select 1 from public.materials m
      where m.id = material_id and m.teacher_id = auth.uid()
    )
  );

drop policy if exists "material_progress_insert" on public.material_progress;
create policy "material_progress_insert" on public.material_progress
  for insert to authenticated
  with check (
    student_id = auth.uid()
    and exists (
      select 1 from public.materials m
      where m.id = material_id and public.is_enrolled_in_class(m.class_id)
    )
  );

drop policy if exists "material_progress_update" on public.material_progress;
create policy "material_progress_update" on public.material_progress
  for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

drop policy if exists "material_progress_delete" on public.material_progress;
create policy "material_progress_delete" on public.material_progress
  for delete to authenticated
  using (student_id = auth.uid());

-- ---- ASSIGNMENTS ----
drop policy if exists "assignments_select" on public.assignments;
create policy "assignments_select" on public.assignments
  for select to authenticated
  using (
    teacher_id = auth.uid()
    or public.is_enrolled_in_class(class_id)
  );

drop policy if exists "assignments_insert_teacher" on public.assignments;
create policy "assignments_insert_teacher" on public.assignments
  for insert to authenticated
  with check (public.is_teacher() and teacher_id = auth.uid() and public.owns_class(class_id));

drop policy if exists "assignments_update_teacher" on public.assignments;
create policy "assignments_update_teacher" on public.assignments
  for update to authenticated
  using (public.is_teacher() and teacher_id = auth.uid())
  with check (public.is_teacher() and teacher_id = auth.uid() and public.owns_class(class_id));

drop policy if exists "assignments_delete_teacher" on public.assignments;
create policy "assignments_delete_teacher" on public.assignments
  for delete to authenticated
  using (public.is_teacher() and teacher_id = auth.uid());

-- ---- SUBMISSIONS ----
drop policy if exists "submissions_select" on public.submissions;
create policy "submissions_select" on public.submissions
  for select to authenticated
  using (
    student_id = auth.uid()
    or exists (
      select 1 from public.assignments a
      where a.id = assignment_id and a.teacher_id = auth.uid()
    )
  );

drop policy if exists "submissions_insert_student" on public.submissions;
create policy "submissions_insert_student" on public.submissions
  for insert to authenticated
  with check (
    public.is_student()
    and student_id = auth.uid()
    and grade is null
    and feedback is null
    and exists (
      select 1 from public.assignments a
      where a.id = assignment_id and public.is_enrolled_in_class(a.class_id)
    )
  );

drop policy if exists "submissions_update" on public.submissions;
create policy "submissions_update" on public.submissions
  for update to authenticated
  using (
    student_id = auth.uid()
    or (
      public.is_teacher()
      and exists (
        select 1 from public.assignments a
        where a.id = assignment_id and a.teacher_id = auth.uid()
      )
    )
  )
  with check (
    student_id = auth.uid()
    or (
      public.is_teacher()
      and exists (
        select 1 from public.assignments a
        where a.id = assignment_id and a.teacher_id = auth.uid()
      )
    )
  );

-- ---- QUIZZES ----
drop policy if exists "quizzes_select" on public.quizzes;
create policy "quizzes_select" on public.quizzes
  for select to authenticated
  using (
    teacher_id = auth.uid()
    or public.is_enrolled_in_class(class_id)
  );

drop policy if exists "quizzes_insert_teacher" on public.quizzes;
create policy "quizzes_insert_teacher" on public.quizzes
  for insert to authenticated
  with check (public.is_teacher() and teacher_id = auth.uid() and public.owns_class(class_id));

drop policy if exists "quizzes_update_teacher" on public.quizzes;
create policy "quizzes_update_teacher" on public.quizzes
  for update to authenticated
  using (public.is_teacher() and teacher_id = auth.uid())
  with check (public.is_teacher() and teacher_id = auth.uid() and public.owns_class(class_id));

drop policy if exists "quizzes_delete_teacher" on public.quizzes;
create policy "quizzes_delete_teacher" on public.quizzes
  for delete to authenticated
  using (public.is_teacher() and teacher_id = auth.uid());

-- ---- QUESTIONS (Kunci jawaban HANYA dapat dibaca pengajar pemilik kuis) ----
drop policy if exists "questions_select_teacher" on public.questions;
create policy "questions_select_teacher" on public.questions
  for select to authenticated
  using (
    public.is_teacher()
    and exists (
      select 1 from public.quizzes q
      where q.id = quiz_id and q.teacher_id = auth.uid()
    )
  );

drop policy if exists "questions_insert_teacher" on public.questions;
create policy "questions_insert_teacher" on public.questions
  for insert to authenticated
  with check (
    public.is_teacher()
    and exists (
      select 1 from public.quizzes q
      where q.id = quiz_id and q.teacher_id = auth.uid()
    )
  );

drop policy if exists "questions_update_teacher" on public.questions;
create policy "questions_update_teacher" on public.questions
  for update to authenticated
  using (
    public.is_teacher()
    and exists (
      select 1 from public.quizzes q
      where q.id = quiz_id and q.teacher_id = auth.uid()
    )
  )
  with check (
    public.is_teacher()
    and exists (
      select 1 from public.quizzes q
      where q.id = quiz_id and q.teacher_id = auth.uid()
    )
  );

drop policy if exists "questions_delete_teacher" on public.questions;
create policy "questions_delete_teacher" on public.questions
  for delete to authenticated
  using (
    public.is_teacher()
    and exists (
      select 1 from public.quizzes q
      where q.id = quiz_id and q.teacher_id = auth.uid()
    )
  );

-- ---- QUIZ RESULTS ----
drop policy if exists "quiz_results_select" on public.quiz_results;
create policy "quiz_results_select" on public.quiz_results
  for select to authenticated
  using (
    student_id = auth.uid()
    or exists (
      select 1 from public.quizzes q
      where q.id = quiz_id and q.teacher_id = auth.uid()
    )
  );

-- ---- CONSULTATIONS ----
drop policy if exists "consultations_select" on public.consultations;
create policy "consultations_select" on public.consultations
  for select to authenticated
  using (
    student_id = auth.uid()
    or teacher_id = auth.uid()
  );

drop policy if exists "consultations_insert_student" on public.consultations;
create policy "consultations_insert_student" on public.consultations
  for insert to authenticated
  with check (
    public.is_student()
    and student_id = auth.uid()
    and answer is null
    and status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.id = teacher_id and p.role = 'teacher'
    )
  );

drop policy if exists "consultations_update_teacher" on public.consultations;
create policy "consultations_update_teacher" on public.consultations
  for update to authenticated
  using (public.is_teacher() and teacher_id = auth.uid())
  with check (public.is_teacher() and teacher_id = auth.uid());

-- ---- ANNOUNCEMENTS ----
drop policy if exists "announcements_select" on public.announcements;
create policy "announcements_select" on public.announcements
  for select to authenticated
  using (
    teacher_id = auth.uid()
    or (
      class_id is not null and public.is_enrolled_in_class(class_id)
    )
    or (
      class_id is null
      and exists (
        select 1
        from public.class_members cm
        join public.classes c on c.id = cm.class_id
        where cm.student_id = auth.uid()
          and c.teacher_id = announcements.teacher_id
      )
    )
  );

drop policy if exists "announcements_insert_teacher" on public.announcements;
create policy "announcements_insert_teacher" on public.announcements
  for insert to authenticated
  with check (
    public.is_teacher()
    and teacher_id = auth.uid()
    and (class_id is null or public.owns_class(class_id))
  );

drop policy if exists "announcements_update_teacher" on public.announcements;
create policy "announcements_update_teacher" on public.announcements
  for update to authenticated
  using (public.is_teacher() and teacher_id = auth.uid())
  with check (public.is_teacher() and teacher_id = auth.uid());

drop policy if exists "announcements_delete_teacher" on public.announcements;
create policy "announcements_delete_teacher" on public.announcements
  for delete to authenticated
  using (public.is_teacher() and teacher_id = auth.uid());

-- ---- FEEDBACK ----
drop policy if exists "feedback_select" on public.feedback;
create policy "feedback_select" on public.feedback
  for select to authenticated
  using (
    student_id = auth.uid()
    or teacher_id = auth.uid()
  );

drop policy if exists "feedback_insert_teacher" on public.feedback;
create policy "feedback_insert_teacher" on public.feedback
  for insert to authenticated
  with check (
    public.is_teacher()
    and teacher_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = student_id and p.role = 'student'
    )
  );

drop policy if exists "feedback_update_teacher" on public.feedback;
create policy "feedback_update_teacher" on public.feedback
  for update to authenticated
  using (public.is_teacher() and teacher_id = auth.uid())
  with check (public.is_teacher() and teacher_id = auth.uid());

drop policy if exists "feedback_delete_teacher" on public.feedback;
create policy "feedback_delete_teacher" on public.feedback
  for delete to authenticated
  using (public.is_teacher() and teacher_id = auth.uid());

-- ============================================================================
-- 6. REALTIME PUBLICATION (Pembaruan Langsung Pelajar <-> Pengajar)
-- ============================================================================

do $$
declare
  tbl text;
  tables text[] := array[
    'classes', 'class_members', 'materials', 'assignments',
    'submissions', 'quizzes', 'quiz_results', 'consultations',
    'announcements', 'feedback'
  ];
begin
  foreach tbl in array tables loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    exception
      when duplicate_object then null;
      when undefined_object then null;
    end;
  end loop;
end $$;

-- ============================================================================
-- 7. LANGKAH PENETAPAN PENGAJAR PERTAMA (Jalankan setelah login Google pertama)
-- ============================================================================
-- Contoh (ganti email dengan akun Google pengajar pertama Anda):
--
-- update public.profiles
-- set role = 'teacher'
-- where email = 'email_pengajar_anda@gmail.com';


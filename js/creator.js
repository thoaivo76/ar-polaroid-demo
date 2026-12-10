import { Compiler } from 'mindar-image';
import {
  FRAME_PRESETS,
  cropToCanvas,
  renderPolaroid,
  renderA4PrintSheet,
} from './polaroid.js';

const DEFAULT_BASE_URL = 'https://thoaivo76.github.io/ar-polaroid-demo';
const DEFAULT_REPO = 'thoaivo76/ar-polaroid-demo';

// DOM Elements
const photoInput = document.getElementById('photoInput');
const videoInput = document.getElementById('videoInput');
const photoDrop = document.getElementById('photoDrop');
const videoDrop = document.getElementById('videoDrop');
const photoStatus = document.getElementById('photoStatus');
const videoStatus = document.getElementById('videoStatus');
const videoWarn = document.getElementById('videoWarn');

const frameGrabber = document.getElementById('frameGrabber');
const grabVideo = document.getElementById('grabVideo');
const grabSlider = document.getElementById('grabSlider');
const grabTime = document.getElementById('grabTime');
const grabFrameBtn = document.getElementById('grabFrameBtn');

const captionInput = document.getElementById('captionInput');
const dateInput = document.getElementById('dateInput');
const slugInput = document.getElementById('slugInput');
const baseUrlInput = document.getElementById('baseUrlInput');
const presetPills = document.querySelectorAll('.preset-pill');

const previewCanvas = document.getElementById('polaroidPreviewCanvas');
const qrUrlPreview = document.getElementById('qrUrlPreview');
const buildBtn = document.getElementById('buildBtn');
const progressWrap = document.getElementById('progressWrap');
const progressFill = document.getElementById('progressFill');
const progressLabel = document.getElementById('progressLabel');

const resultBox = document.getElementById('resultBox');
const dlPolaroidBtn = document.getElementById('dlPolaroidBtn');
const dlA4Btn = document.getElementById('dlA4Btn');
const dlZipBtn = document.getElementById('dlZipBtn');
const buildError = document.getElementById('buildError');

// GitHub 1-click publish elements
const ghRepoInput = document.getElementById('ghRepoInput');
const ghBranchInput = document.getElementById('ghBranchInput');
const ghTokenInput = document.getElementById('ghTokenInput');
const ghPublishBtn = document.getElementById('ghPublishBtn');
const ghStatus = document.getElementById('ghStatus');

// State
let currentPreset = 'polaroid-6x9';
let photoSource = null; // HTMLImageElement or HTMLCanvasElement
let videoFile = null;
let videoMeta = { width: 0, height: 0, duration: 0 };
let slugManuallyEdited = false;

let builtArtifacts = null; // { id, meta, photoBlob, videoBlob, mindBlob, polaroidBlob, a4Blob, qrUrl }

// Helpers
function slugify(str) {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36) || `ar-${Date.now().toString(36)}`;
}

function detectBaseUrl() {
  const loc = window.location;
  if (loc.hostname === 'localhost' || loc.hostname === '127.0.0.1' || loc.protocol === 'file:') {
    return DEFAULT_BASE_URL;
  }
  const dir = loc.pathname.replace(/\/[^/]*$/, '');
  return `${loc.origin}${dir}`;
}

function detectGithubRepo() {
  const host = window.location.hostname;
  if (host.endsWith('.github.io')) {
    const owner = host.replace('.github.io', '');
    const firstSeg = window.location.pathname.split('/').filter(Boolean)[0];
    if (firstSeg) return `${owner}/${firstSeg}`;
  }
  return localStorage.getItem('ar_gh_repo') || DEFAULT_REPO;
}

function getQrUrl() {
  const base = (baseUrlInput.value || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const id = slugify(slugInput.value || captionInput.value || 'my-ar-photo');
  return `${base}/view.html?id=${encodeURIComponent(id)}`;
}

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function setProgress(pct, label) {
  progressWrap.classList.add('visible');
  progressFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
  progressLabel.textContent = label;
}

function updatePreview() {
  const qrUrl = getQrUrl();
  qrUrlPreview.textContent = qrUrl;
  renderPolaroid({
    canvas: previewCanvas,
    imageSource: photoSource,
    presetId: currentPreset,
    caption: captionInput.value,
    dateText: dateInput.value,
    qrUrl,
    scale: 0.52,
  });
  buildBtn.disabled = !(photoSource && videoFile);
}

function canvasToBlob(canvas, type = 'image/png', quality = 0.92) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Không thể xuất ảnh từ Canvas.'));
    }, type, quality);
  });
}

function blobToImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function blobToBase64(blob) {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

// Initialize default form values
const now = new Date();
dateInput.value = `${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
baseUrlInput.value = detectBaseUrl();
ghRepoInput.value = detectGithubRepo();
ghBranchInput.value = localStorage.getItem('ar_gh_branch') || 'main';
ghTokenInput.value = localStorage.getItem('ar_gh_token') || '';

// Photo Upload
async function handlePhotoFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  try {
    photoSource = await blobToImage(file);
    photoStatus.textContent = `✓ ${file.name} (${photoSource.naturalWidth}×${photoSource.naturalHeight})`;
    resultBox.classList.remove('visible');
    updatePreview();
  } catch (err) {
    photoStatus.textContent = 'Không đọc được file ảnh này.';
  }
}

photoInput.addEventListener('change', (e) => handlePhotoFile(e.target.files[0]));

// Video Upload
function handleVideoFile(file) {
  if (!file || !file.type.startsWith('video/')) return;
  videoFile = file;
  videoStatus.textContent = `✓ ${file.name} (${formatBytes(file.size)})`;
  if (file.size > 22 * 1024 * 1024) {
    videoWarn.textContent =
      '⚠ Video hơi lớn (>22MB). GitHub Pages & mạng 4G nên dùng video <15MB (5–15 giây) để quét mở nhanh hơn.';
  } else {
    videoWarn.textContent = '';
  }

  const url = URL.createObjectURL(file);
  grabVideo.src = url;
  grabVideo.onloadedmetadata = () => {
    videoMeta = {
      width: grabVideo.videoWidth,
      height: grabVideo.videoHeight,
      duration: grabVideo.duration || 0,
    };
    grabSlider.max = Math.max(0.1, videoMeta.duration);
    grabSlider.value = 0;
    grabTime.textContent = `0.0s / ${videoMeta.duration.toFixed(1)}s`;
    frameGrabber.classList.add('visible');

    // If user hasn't uploaded a separate photo yet, auto-grab first frame once seeked!
    grabVideo.currentTime = 0.05;
  };
  grabVideo.onseeked = () => {
    if (!photoSource && grabVideo.videoWidth > 0) {
      captureCurrentVideoFrame(true);
    }
  };

  resultBox.classList.remove('visible');
  updatePreview();
}

function captureCurrentVideoFrame(isAuto = false) {
  if (!grabVideo.videoWidth) return;
  const c = document.createElement('canvas');
  c.width = grabVideo.videoWidth;
  c.height = grabVideo.videoHeight;
  c.getContext('2d').drawImage(grabVideo, 0, 0, c.width, c.height);
  photoSource = c;
  photoStatus.textContent = isAuto
    ? `✓ Tự động lấy khung hình đầu từ video (${c.width}×${c.height}) — bạn vẫn có thể tải ảnh riêng`
    : `✓ Đã lấy khung hình tại ${grabVideo.currentTime.toFixed(1)}s (${c.width}×${c.height})`;
  updatePreview();
}

videoInput.addEventListener('change', (e) => handleVideoFile(e.target.files[0]));

grabSlider.addEventListener('input', () => {
  const t = parseFloat(grabSlider.value) || 0;
  grabVideo.currentTime = t;
  grabTime.textContent = `${t.toFixed(1)}s / ${(videoMeta.duration || 0).toFixed(1)}s`;
});

grabFrameBtn.addEventListener('click', () => captureCurrentVideoFrame(false));

// Drag and drop styling
[
  [photoDrop, handlePhotoFile],
  [videoDrop, handleVideoFile],
].forEach(([zone, handler]) => {
  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('dragover');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('dragover');
    if (e.dataTransfer.files[0]) handler(e.dataTransfer.files[0]);
  });
});

// Form interactions
captionInput.addEventListener('input', () => {
  if (!slugManuallyEdited) {
    slugInput.value = slugify(captionInput.value);
  }
  updatePreview();
});

slugInput.addEventListener('input', () => {
  slugManuallyEdited = slugInput.value.trim().length > 0;
  updatePreview();
});

dateInput.addEventListener('input', updatePreview);
baseUrlInput.addEventListener('input', updatePreview);

presetPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    presetPills.forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    currentPreset = pill.dataset.preset;
    resultBox.classList.remove('visible');
    updatePreview();
  });
});

// Build & Compile .mind + 300 DPI Polaroid + A4 Sheet
buildBtn.addEventListener('click', async () => {
  if (!photoSource || !videoFile) return;
  buildBtn.disabled = true;
  buildError.className = 'status-banner';
  resultBox.classList.remove('visible');

  try {
    const preset = FRAME_PRESETS[currentPreset];
    const id = slugify(slugInput.value || captionInput.value || 'ar-photo');
    slugInput.value = id;
    const qrUrl = getQrUrl();

    setProgress(8, '1/4 · Đang cắt ảnh khớp đúng tỷ lệ khung Polaroid...');
    const croppedCanvas = cropToCanvas(photoSource, preset.photoAspect, 900);
    const photoBlob = await canvasToBlob(croppedCanvas, 'image/jpeg', 0.92);
    const croppedImg = await blobToImage(photoBlob);

    setProgress(15, '2/4 · Đang biên dịch dữ liệu nhận diện AR (.mind) ngay trên trình duyệt...');
    const compiler = new Compiler();
    await compiler.compileImageTargets([croppedImg], (progress) => {
      // MindAR progress is 0..100
      const mapped = 15 + Math.round(progress * 0.65);
      setProgress(
        mapped,
        `2/4 · Đang biên dịch ảnh tracking AR (.mind): ${Math.round(progress)}%`
      );
    });
    const exportedBuffer = await compiler.exportData();
    const mindBlob = new Blob([exportedBuffer], { type: 'application/octet-stream' });

    setProgress(85, '3/4 · Đang xuất khung ảnh Polaroid 300 DPI kèm QR code...');
    // Ensure Google fonts are loaded before high-res print render
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const polaroidCanvas = renderPolaroid({
      imageSource: croppedImg,
      presetId: currentPreset,
      caption: captionInput.value,
      dateText: dateInput.value,
      qrUrl,
      scale: 1,
    });
    const polaroidBlob = await canvasToBlob(polaroidCanvas, 'image/png');

    setProgress(94, '4/4 · Đang dàn trang tờ in A4 có đường cắt...');
    const a4Canvas = renderA4PrintSheet(polaroidCanvas, currentPreset);
    const a4Blob = await canvasToBlob(a4Canvas, 'image/png');

    const meta = {
      id,
      caption: captionInput.value.trim() || 'Kỷ niệm sống động',
      date: dateInput.value.trim(),
      presetId: currentPreset,
      presetName: preset.name,
      photoAspect: preset.photoAspect,
      videoWidth: videoMeta.width || 540,
      videoHeight: videoMeta.height || 720,
      photoFile: 'photo.jpg',
      videoFile: 'video.mp4',
      targetFile: 'target.mind',
      polaroidFile: 'polaroid.png',
      createdAt: new Date().toISOString(),
    };

    builtArtifacts = {
      id,
      meta,
      photoBlob,
      videoBlob: videoFile,
      mindBlob,
      polaroidBlob,
      a4Blob,
      qrUrl,
    };

    setProgress(100, 'Hoàn tất! Đã tạo xong ảnh in 300 DPI + dữ liệu AR (.mind).');
    resultBox.classList.add('visible');
    ghStatus.className = 'status-banner';
  } catch (err) {
    console.error('Build failed:', err);
    buildError.textContent = `Lỗi khi tạo ảnh AR: ${err.message || err}`;
    buildError.className = 'status-banner error';
  } finally {
    buildBtn.disabled = false;
  }
});

// Download Handlers
dlPolaroidBtn.addEventListener('click', () => {
  if (!builtArtifacts) return;
  downloadBlob(builtArtifacts.polaroidBlob, `${builtArtifacts.id}-polaroid-300dpi.png`);
});

dlA4Btn.addEventListener('click', () => {
  if (!builtArtifacts) return;
  downloadBlob(builtArtifacts.a4Blob, `${builtArtifacts.id}-print-A4-300dpi.png`);
});

dlZipBtn.addEventListener('click', async () => {
  if (!builtArtifacts) return;
  const { id, meta, photoBlob, videoBlob, mindBlob, polaroidBlob, a4Blob, qrUrl } = builtArtifacts;
  const zip = new window.JSZip();
  const folder = zip.folder(`items/${id}`);
  folder.file('meta.json', JSON.stringify(meta, null, 2));
  folder.file('photo.jpg', photoBlob);
  folder.file('video.mp4', videoBlob);
  folder.file('target.mind', mindBlob);
  folder.file('polaroid.png', polaroidBlob);
  folder.file('print-a4.png', a4Blob);

  zip.file(
    'HUONG-DAN-PUSH.txt',
    [
      `HƯỚNG DẪN ĐẨY ẢNH AR "${id}" LÊN GITHUB PAGES`,
      '================================================',
      `1. Giải nén thư mục items/${id}/ vào đúng thư mục items/ trong repo GitHub của bạn.`,
      `2. (Tùy chọn) Thêm mục "${id}" vào file items/index.json để hiện lên trang chủ.`,
      '3. Chạy lệnh:',
      '   git add items/',
      `   git commit -m "Add AR photo: ${id}"`,
      '   git push',
      '',
      `4. Đợi ~30–60 giây để GitHub Pages cập nhật, sau đó quét mã QR trên ảnh:`,
      `   ${qrUrl}`,
    ].join('\n')
  );

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(zipBlob, `ar-polaroid-${id}.zip`);
});

// 1-Click Publish to GitHub Pages via GitHub Contents API
async function putGithubFile({ owner, repo, branch, token, path, contentBase64, message }) {
  const apiBase = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };

  // Check if file exists to grab SHA for updates
  let sha;
  const checkRes = await fetch(`${apiBase}?ref=${encodeURIComponent(branch)}`, { headers });
  if (checkRes.ok) {
    const existing = await checkRes.json();
    sha = existing.sha;
  }

  const body = {
    message,
    content: contentBase64,
    branch,
  };
  if (sha) body.sha = sha;

  const putRes = await fetch(apiBase, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  });
  if (!putRes.ok) {
    const errJson = await putRes.json().catch(() => ({}));
    throw new Error(errJson.message || `GitHub API lỗi HTTP ${putRes.status} tại ${path}`);
  }
  return putRes.json();
}

ghPublishBtn.addEventListener('click', async () => {
  if (!builtArtifacts) return;
  const repoVal = ghRepoInput.value.trim();
  const branch = ghBranchInput.value.trim() || 'main';
  const token = ghTokenInput.value.trim();

  if (!repoVal.includes('/')) {
    ghStatus.textContent = 'Vui lòng nhập đúng định dạng owner/repo (vd: thoaivo76/ar-polaroid-demo).';
    ghStatus.className = 'status-banner error';
    return;
  }
  if (!token) {
    ghStatus.textContent = 'Vui lòng nhập GitHub Personal Access Token (có quyền Contents: Read & Write).';
    ghStatus.className = 'status-banner error';
    return;
  }

  localStorage.setItem('ar_gh_repo', repoVal);
  localStorage.setItem('ar_gh_branch', branch);
  localStorage.setItem('ar_gh_token', token);

  const [owner, repo] = repoVal.split('/');
  const { id, meta, photoBlob, videoBlob, mindBlob, polaroidBlob, qrUrl } = builtArtifacts;

  ghPublishBtn.disabled = true;
  ghStatus.className = 'status-banner info';

  try {
    const filesToUpload = [
      { path: `items/${id}/photo.jpg`, blob: photoBlob, label: 'ảnh gốc (photo.jpg)' },
      { path: `items/${id}/target.mind`, blob: mindBlob, label: 'dữ liệu AR (target.mind)' },
      { path: `items/${id}/video.mp4`, blob: videoBlob, label: 'video (video.mp4)' },
      { path: `items/${id}/polaroid.png`, blob: polaroidBlob, label: 'ảnh Polaroid in (polaroid.png)' },
      {
        path: `items/${id}/meta.json`,
        blob: new Blob([JSON.stringify(meta, null, 2)], { type: 'application/json' }),
        label: 'metadata (meta.json)',
      },
    ];

    for (let i = 0; i < filesToUpload.length; i++) {
      const f = filesToUpload[i];
      ghStatus.textContent = `Đang đẩy (${i + 1}/${filesToUpload.length + 1}): ${f.label}...`;
      const b64 = await blobToBase64(f.blob);
      await putGithubFile({
        owner,
        repo,
        branch,
        token,
        path: f.path,
        contentBase64: b64,
        message: `Add AR Polaroid ${id}: ${f.path}`,
      });
    }

    // Update items/index.json
    ghStatus.textContent = `Đang cập nhật danh sách thư viện (items/index.json)...`;
    let list = [];
    try {
      const idxRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contents/items/index.json?ref=${encodeURIComponent(branch)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github+json',
          },
        }
      );
      if (idxRes.ok) {
        const idxData = await idxRes.json();
        const decoded = decodeURIComponent(escape(atob(idxData.content.replace(/\n/g, ''))));
        list = JSON.parse(decoded);
      }
    } catch (_) {
      list = [];
    }

    const entry = {
      id: meta.id,
      caption: meta.caption,
      date: meta.date,
      presetName: meta.presetName,
      polaroidFile: `items/${id}/polaroid.png`,
      createdAt: meta.createdAt,
    };
    list = [entry, ...list.filter((item) => item.id !== id)];
    const idxBlob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' });
    await putGithubFile({
      owner,
      repo,
      branch,
      token,
      path: 'items/index.json',
      contentBase64: await blobToBase64(idxBlob),
      message: `Register AR Polaroid ${id} in index`,
    });

    ghStatus.className = 'status-banner success';
    ghStatus.innerHTML = `✓ Đã đẩy thành công lên <strong>${owner}/${repo}</strong>! Chờ ~30–60 giây để GitHub Pages cập nhật rồi quét mã QR trên ảnh, hoặc mở trực tiếp: <a href="${qrUrl}" target="_blank" style="text-decoration:underline;color:#fff">${qrUrl}</a>`;
  } catch (err) {
    console.error('GitHub publish error:', err);
    ghStatus.className = 'status-banner error';
    ghStatus.textContent = `Lỗi khi đẩy lên GitHub: ${err.message}`;
  } finally {
    ghPublishBtn.disabled = false;
  }
});

// Initial preview render
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(updatePreview);
} else {
  updatePreview();
}

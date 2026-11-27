export const CROP_CATEGORIES = [
  'Vegetables',
  'Fruits',
  'Grains & Pulses',
  'Spices & Herbs',
  'Leafy Greens',
  'Oilseeds',
  'Other',
];

export const QUANTITY_UNITS = ['kg', 'quintal', 'tonne'];

export const FARMING_METHODS = ['Organic', 'Natural', 'Conventional'];

export const BATCH_STATUSES = ['Pending', 'Active', 'Completed'];

const PHONE_REGEX = /^[0-9+()\-\s]{7,20}$/;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_RAW_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_STORED_DATA_URL_LENGTH = 340000;

export function validateFarmerProfileForm(form) {
  const errors = {};
  const checkStr = (key, label, min, max) => {
    const val = String(form[key] || '').trim();
    if (!val) {
      errors[key] = `${label} is required.`;
    } else if (val.length < min || val.length > max) {
      errors[key] = `${label} must be between ${min} and ${max} characters.`;
    }
  };

  checkStr('fullName', 'Full name', 2, 100);
  checkStr('farmName', 'Farm name', 2, 120);
  checkStr('village', 'Village', 2, 80);
  checkStr('district', 'District', 2, 80);
  checkStr('state', 'State', 2, 80);
  checkStr('farmLocation', 'Farm location', 2, 180);

  const phone = String(form.phone || '').trim();
  const digits = phone.replace(/\D/g, '');
  if (!phone) {
    errors.phone = 'Phone number is required.';
  } else if (!PHONE_REGEX.test(phone) || digits.length < 7 || digits.length > 15) {
    errors.phone = 'Enter a valid phone number (7 to 15 digits).';
  }

  if (!FARMING_METHODS.includes(form.farmingMethod)) {
    errors.farmingMethod = 'Select a valid farming method.';
  }

  return errors;
}

export function validateBatchForm(form, { requireImage = true } = {}) {
  const errors = {};

  const cropName = String(form.cropName || '').trim();
  if (!cropName) {
    errors.cropName = 'Crop name is required.';
  } else if (cropName.length < 2 || cropName.length > 80) {
    errors.cropName = 'Crop name must be 2 to 80 characters.';
  }

  if (!CROP_CATEGORIES.includes(form.cropCategory)) {
    errors.cropCategory = 'Select a crop category.';
  }

  const variety = String(form.variety || '').trim();
  if (!variety) {
    errors.variety = 'Produce variety is required.';
  } else if (variety.length > 80) {
    errors.variety = 'Produce variety must be 80 characters or fewer.';
  }

  const qtyNum = Number(form.quantity);
  if (form.quantity === '' || form.quantity === null || form.quantity === undefined) {
    errors.quantity = 'Quantity is required.';
  } else if (!Number.isFinite(qtyNum) || qtyNum <= 0 || qtyNum > 1000000) {
    errors.quantity = 'Enter a positive quantity up to 1,000,000.';
  }

  if (!QUANTITY_UNITS.includes(form.unit)) {
    errors.unit = 'Select a valid unit (kg, quintal, or tonne).';
  }

  const harvestDate = String(form.harvestDate || '').trim();
  if (!harvestDate) {
    errors.harvestDate = 'Harvest date is required.';
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(harvestDate)) {
    errors.harvestDate = 'Enter a valid harvest date.';
  } else {
    const parsed = new Date(`${harvestDate}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) {
      errors.harvestDate = 'Enter a valid calendar date.';
    }
  }

  const farmLocation = String(form.farmLocation || '').trim();
  if (!farmLocation) {
    errors.farmLocation = 'Farm location is required.';
  } else if (farmLocation.length < 2 || farmLocation.length > 180) {
    errors.farmLocation = 'Farm location must be 2 to 180 characters.';
  }

  if (!FARMING_METHODS.includes(form.farmingMethod)) {
    errors.farmingMethod = 'Select a valid farming method.';
  }

  const certName = String(form.certificationName || '').trim();
  if (certName.length > 100) {
    errors.certificationName = 'Certification name must be 100 characters or fewer.';
  }

  const certId = String(form.certificationId || '').trim();
  if (certId.length > 80) {
    errors.certificationId = 'Certification ID must be 80 characters or fewer.';
  }

  const notes = String(form.notes || '').trim();
  if (notes.length > 1000) {
    errors.notes = 'Additional notes must be 1,000 characters or fewer.';
  }

  if (requireImage && !form.cropImageUrl) {
    errors.cropImage = 'Please upload a crop image (JPG, PNG, or WebP).';
  } else if (form.cropImageUrl && form.cropImageUrl.length > MAX_STORED_DATA_URL_LENGTH) {
    errors.cropImage = 'Processed image exceeds allowed storage size. Please choose a smaller image.';
  }

  if (form.status && !BATCH_STATUSES.includes(form.status)) {
    errors.status = 'Select a valid batch status.';
  }

  return errors;
}

export function validateAndCompressImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No image file selected.'));
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      reject(new Error('Unsupported file format. Upload a JPG, PNG, or WebP image.'));
      return;
    }

    if (file.size > MAX_RAW_IMAGE_BYTES) {
      reject(new Error('Image file is too large. Maximum allowed size is 5 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const maxDimension = 800;
        let { width, height } = img;

        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser canvas is unavailable for image processing.'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        if (dataUrl.length > MAX_STORED_DATA_URL_LENGTH) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.56);
        }

        if (dataUrl.length > MAX_STORED_DATA_URL_LENGTH) {
          reject(new Error('Image remains too large after compression. Choose a simpler photo.'));
          return;
        }

        resolve({
          dataUrl,
          fileName: String(file.name || 'crop-image.jpg').slice(0, 120),
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function formatFirestoreDate(value, withTime = false) {
  if (!value) return 'Just now';

  let dateObj = null;
  if (typeof value?.toDate === 'function') {
    dateObj = value.toDate();
  } else if (value instanceof Date) {
    dateObj = value;
  } else if (typeof value === 'string') {
    dateObj = /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T00:00:00`)
      : new Date(value);
  }

  if (!dateObj || Number.isNaN(dateObj.getTime())) {
    return '—';
  }

  return dateObj.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

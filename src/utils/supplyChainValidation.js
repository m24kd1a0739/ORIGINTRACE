export function validateDistributorReceiveForm(form) {
  const errors = {};
  const qty = Number(form.receivedQuantity);

  if (form.receivedQuantity === '' || form.receivedQuantity === null || form.receivedQuantity === undefined) {
    errors.receivedQuantity = 'Received quantity is required.';
  } else if (!Number.isFinite(qty) || qty <= 0 || qty > 1000000) {
    errors.receivedQuantity = 'Enter a valid positive quantity.';
  }

  if (!String(form.receivedDateTime || '').trim()) {
    errors.receivedDateTime = 'Received date and time are required.';
  }

  const location = String(form.location || '').trim();
  if (!location || location.length < 2 || location.length > 180) {
    errors.location = 'Current receiving location is required (2–180 characters).';
  }

  const transport = String(form.transportDetails || '').trim();
  if (!transport || transport.length < 2 || transport.length > 140) {
    errors.transportDetails = 'Transport / vehicle details are required (2–140 characters).';
  }

  if (!['accept', 'reject'].includes(form.decision)) {
    errors.decision = 'Select Accept or Reject delivery.';
  }

  if (String(form.notes || '').length > 1000) {
    errors.notes = 'Notes must be 1,000 characters or fewer.';
  }

  return errors;
}

export function validateDistributorDispatchForm(form, availableQty) {
  const errors = {};
  const qty = Number(form.dispatchedQuantity);

  if (!form.batchId) {
    errors.batchId = 'Select an accepted batch to dispatch.';
  }

  if (form.dispatchedQuantity === '' || form.dispatchedQuantity === null || form.dispatchedQuantity === undefined) {
    errors.dispatchedQuantity = 'Dispatched quantity is required.';
  } else if (!Number.isFinite(qty) || qty <= 0 || qty > 1000000) {
    errors.dispatchedQuantity = 'Enter a valid positive quantity.';
  } else if (availableQty !== null && availableQty !== undefined && qty > Number(availableQty)) {
    errors.dispatchedQuantity = `Dispatched quantity cannot exceed available stock (${availableQty}).`;
  }

  const dispatchLoc = String(form.dispatchLocation || '').trim();
  if (!dispatchLoc || dispatchLoc.length < 2 || dispatchLoc.length > 180) {
    errors.dispatchLocation = 'Dispatch location is required (2–180 characters).';
  }

  const destination = String(form.destination || '').trim();
  if (!destination || destination.length < 2 || destination.length > 180) {
    errors.destination = 'Destination address is required (2–180 characters).';
  }

  if (!String(form.retailerId || '').trim()) {
    errors.retailerId = 'Select or enter the destination Retailer ID.';
  }

  if (!String(form.dispatchDateTime || '').trim()) {
    errors.dispatchDateTime = 'Dispatch date and time are required.';
  }

  const transportRef = String(form.transportRef || '').trim();
  if (!transportRef || transportRef.length < 2 || transportRef.length > 140) {
    errors.transportRef = 'Vehicle / transport reference is required (2–140 characters).';
  }

  if (String(form.notes || '').length > 1000) {
    errors.notes = 'Notes must be 1,000 characters or fewer.';
  }

  return errors;
}

export function validateBatchSplitForm(children, availableQty) {
  const errors = {};
  if (!Array.isArray(children) || children.length < 2) {
    errors.general = 'A split must produce at least 2 child batches.';
    return errors;
  }

  let total = 0;
  children.forEach((child, idx) => {
    const qty = Number(child.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      errors[`child_${idx}`] = `Child batch #${idx + 1} quantity must be greater than 0.`;
    } else {
      total += qty;
    }
  });

  if (total > Number(availableQty)) {
    errors.general = `Total split quantity (${total}) exceeds available batch quantity (${availableQty}).`;
  }

  return errors;
}

export function validateRetailerReceiveForm(form) {
  const errors = {};
  const qty = Number(form.receivedQuantity);

  if (form.receivedQuantity === '' || form.receivedQuantity === null || form.receivedQuantity === undefined) {
    errors.receivedQuantity = 'Received quantity is required.';
  } else if (!Number.isFinite(qty) || qty <= 0 || qty > 1000000) {
    errors.receivedQuantity = 'Enter a valid positive quantity.';
  }

  const location = String(form.retailLocation || '').trim();
  if (!location || location.length < 2 || location.length > 180) {
    errors.retailLocation = 'Retail location is required (2–180 characters).';
  }

  if (!String(form.receivedDateTime || '').trim()) {
    errors.receivedDateTime = 'Receiving date and time are required.';
  }

  if (!['accept', 'reject'].includes(form.decision)) {
    errors.decision = 'Select Accept or Reject delivery.';
  }

  if (String(form.notes || '').length > 1000) {
    errors.notes = 'Notes must be 1,000 characters or fewer.';
  }

  return errors;
}

export function getNowDateTimeLocalValue() {
  const now = new Date();
  const tzOffsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}

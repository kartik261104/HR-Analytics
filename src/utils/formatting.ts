export function formatINR(amount: number, compact = false): string {
  if (compact) {
    if (amount >= 10000000) {
      return `INR ${(amount / 10000000).toFixed(2)} Cr`;
    }
    if (amount >= 100000) {
      return `INR ${(amount / 100000).toFixed(2)} L`;
    }
  }
  return `INR ${amount.toLocaleString('en-IN')}`;
}

export function formatINRShort(amount: number): string {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(1)} L`;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatNumberIN(value: number): string {
  return value.toLocaleString('en-IN');
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatISTTimestamp(isoOrLabel: string): string {
  return isoOrLabel.includes('IST') ? isoOrLabel : `${isoOrLabel} IST`;
}

export function downloadCSVFile(filename: string, rows: string[][]): void {
  const csvContent = rows
    .map((row) =>
      row
        .map((cell) => {
          const escaped = String(cell ?? '').replace(/"/g, '""');
          return `"${escaped}"`;
        })
        .join(',')
    )
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

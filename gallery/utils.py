"""
Shared utilities — mirrors the Express/PHP/Next.js config helpers.
"""

from datetime import datetime


def parse_size(size_str: str) -> int:
    """Parse a size string like '16M' → bytes."""
    unit = size_str[-1].upper()
    val = int(size_str[:-1])
    multipliers = {'G': 1073741824, 'M': 1048576, 'K': 1024}
    return val * multipliers.get(unit, 1)


def format_bytes(bytes_val: int, precision: int = 2) -> str:
    """Format byte count to human-readable string."""
    if not bytes_val:
        return '0 B'
    units = ['B', 'KB', 'MB', 'GB']
    import math
    pow_val = min(int(math.log(bytes_val, 1024)), 3)
    return f'{bytes_val / (1024 ** pow_val):.{precision if pow_val > 0 else 0}f} {units[pow_val]}'


def get_year_month_dir() -> dict:
    """Get current year/month directory structure."""
    now = datetime.now()
    year = str(now.year)
    month = f'{now.month:02d}'
    return {'year': year, 'month': month, 'relative': f'{year}/{month}'}

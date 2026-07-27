"""
Custom template tags and filters for the gallery app.
"""
from django import template
from django.template.defaultfilters import stringfilter

register = template.Library()


@register.filter
@stringfilter
def format_bytes(value):
    """Format a byte count to human-readable string (e.g., 1048576 → '1.00 MB')."""
    try:
        bytes_val = int(value)
    except (ValueError, TypeError):
        return value

    if bytes_val == 0:
        return '0 B'

    import math
    units = ['B', 'KB', 'MB', 'GB']
    pow_val = min(int(math.log(bytes_val, 1024)), 3)
    precision = 2 if pow_val > 0 else 0
    return f'{bytes_val / (1024 ** pow_val):.{precision}f} {units[pow_val]}'


@register.filter
def multiply(value, arg):
    """Multiply a value by an argument."""
    try:
        return float(value) * float(arg)
    except (ValueError, TypeError):
        return value

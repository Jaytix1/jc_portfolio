def binary_search(items, target):
    """Return the index of target in a sorted list, or -1 if it is missing."""
    low, high = 0, len(items) - 1

    while low <= high:
        mid = (low + high) // 2
        if items[mid] == target:
            return mid
        if items[mid] < target:
            low = mid + 1
        else:
            high = mid - 1

    return -1

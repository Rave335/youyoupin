from fastapi import Query

PAGE_SIZE_DEFAULT = 20
PAGE_SIZE_MAX = 100


def pagination_params(
    page: int = Query(1, ge=1),
    page_size: int = Query(PAGE_SIZE_DEFAULT, ge=1, le=PAGE_SIZE_MAX),
):
    return {"page": page, "page_size": page_size, "offset": (page - 1) * page_size}

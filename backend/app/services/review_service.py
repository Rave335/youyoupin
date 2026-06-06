from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.review import Review
from app.models.user import User
from app.models.order import Order, OrderItem
from app.schemas.review import ReviewCreate


class ReviewService:

    @staticmethod
    async def get_product_reviews(
        db: AsyncSession, product_id: int, page: int = 1, page_size: int = 10
    ) -> tuple[list[dict], int]:
        count_q = select(func.count()).select_from(Review).where(Review.product_id == product_id)
        total = (await db.execute(count_q)).scalar() or 0

        result = await db.execute(
            select(Review, User.username)
            .join(User, Review.user_id == User.id)
            .where(Review.product_id == product_id)
            .order_by(Review.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        rows = result.all()
        reviews = []
        for review, username in rows:
            d = {
                "id": review.id,
                "user_id": review.user_id,
                "product_id": review.product_id,
                "order_id": review.order_id,
                "rating": review.rating,
                "content": review.content,
                "username": username,
                "created_at": review.created_at,
            }
            reviews.append(d)
        return reviews, total

    @staticmethod
    async def can_user_review(
        db: AsyncSession, product_id: int, user_id: int
    ) -> dict:
        """检查用户是否有资格评价：需要有一笔已完成且包含该商品的订单"""
        result = await db.execute(
            select(Order.id, Order.order_no)
            .join(OrderItem, OrderItem.order_id == Order.id)
            .where(
                Order.user_id == user_id,
                Order.status == "completed",
                OrderItem.product_id == product_id,
            )
            .limit(1)
        )
        row = result.first()
        if row:
            # 检查是否已经评价过
            existing = await db.execute(
                select(Review).where(
                    Review.user_id == user_id,
                    Review.product_id == product_id,
                )
            )
            already = existing.scalar_one_or_none()
            return {
                "can_review": True,
                "already_reviewed": already is not None,
                "order_id": row.id,
                "order_no": row.order_no,
            }
        return {"can_review": False, "already_reviewed": False, "order_id": None, "order_no": None}

    @staticmethod
    async def create_review(
        db: AsyncSession, product_id: int, user_id: int, data: ReviewCreate
    ) -> Review:
        # 校验：必须有一笔已完成且包含该商品的订单
        check = await ReviewService.can_user_review(db, product_id, user_id)
        if not check["can_review"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="您需要完成一笔包含该商品的订单后才能评价",
            )
        if check["already_reviewed"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="您已评价过该商品，无法重复评价",
            )

        review = Review(
            user_id=user_id,
            product_id=product_id,
            order_id=check["order_id"],
            rating=data.rating,
            content=data.content,
        )
        db.add(review)
        await db.commit()
        await db.refresh(review)

        # 更新商品平均分
        avg_result = await db.execute(
            select(func.avg(Review.rating)).where(Review.product_id == product_id)
        )
        avg_rating = avg_result.scalar()
        if avg_rating is not None:
            from app.models.product import Product
            product = await db.get(Product, product_id)
            if product:
                product.rating = round(float(avg_rating), 1)
                await db.commit()

        return review

    @staticmethod
    async def delete_review(db: AsyncSession, review_id: int, user_id: int):
        review = await db.get(Review, review_id)
        if not review:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="评论不存在")
        if review.user_id != user_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="无权删除该评论")
        await db.delete(review)
        await db.commit()

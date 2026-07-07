from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework.validators import UniqueValidator
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from apps.accounts.services.process_admin_scope import get_effective_process_type_ids
from apps.calendar_master.models import ProcessType

from .models import User


class UserSerializer(serializers.ModelSerializer):
    assigned_process_types = serializers.SerializerMethodField()
    assigned_process_type_names = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "role",
            "assigned_process_types",
            "assigned_process_type_names",
            "must_change_password",
            "show_external_contact",
            "show_technical_contact",
            "is_email_verified",
            "created_at",
        ]

    def get_assigned_process_type_names(self, obj):
        process_type_ids = get_effective_process_type_ids(obj)
        return list(ProcessType.objects.filter(id__in=process_type_ids).order_by("name").values_list("name", flat=True))

    def get_assigned_process_types(self, obj):
        return sorted(get_effective_process_type_ids(obj))


class ContactUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name"]


class UserCreateSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(validators=[])
    password = serializers.CharField(write_only=True, required=False, allow_blank=False)

    class Meta:
        model = User
        fields = ["email", "first_name", "last_name", "role", "assigned_process_types", "show_external_contact", "show_technical_contact", "password"]
        extra_kwargs = {"assigned_process_types": {"required": False}}

    def validate_email(self, value):
        email = User.objects.normalize_email_address(value)
        if User.objects.filter(email__iexact=email, is_active=True).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return email

    def create(self, validated_data):
        password = validated_data.pop("password", None)
        assigned_process_types = validated_data.pop("assigned_process_types", [])
        user = User.objects.create_user(
            email=validated_data["email"],
            password=password,
            first_name=validated_data.get("first_name", ""),
            last_name=validated_data.get("last_name", ""),
            role=validated_data.get("role", "VIEWER"),
            show_external_contact=validated_data.get("show_external_contact", False),
            show_technical_contact=validated_data.get("show_technical_contact", False),
            is_active=True,
        )
        user.assigned_process_types.set(assigned_process_types)
        return user


class UserUpdateSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(
        validators=[
            UniqueValidator(
                queryset=User.objects.filter(is_active=True),
                message="A user with this email already exists.",
            )
        ]
    )

    class Meta:
        model = User
        fields = ["email", "first_name", "last_name", "role", "assigned_process_types", "show_external_contact", "show_technical_contact"]
        extra_kwargs = {"assigned_process_types": {"required": False}}

    def validate_email(self, value):
        return User.objects.normalize_email_address(value)


class LoginSerializer(TokenObtainPairSerializer):
    username_field = User.EMAIL_FIELD

    def validate(self, attrs):
        email = User.objects.normalize_email_address(attrs.get("email", ""))
        attrs["email"] = email
        existing_user = User.objects.filter(email__iexact=email).first()
        if existing_user and not existing_user.is_email_verified:
            raise serializers.ValidationError(
                {
                    "code": "email_not_verified",
                    "detail": "Your email address has not been verified yet.",
                    "email": email,
                }
            )
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    new_password = serializers.CharField(write_only=True)

    def validate_new_password(self, value):
        validate_password(value, self.context["request"].user)
        return value


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True)
    receive_notifications = serializers.BooleanField(required=False, default=True)

    def validate_email(self, value):
        email = User.objects.normalize_email_address(value)
        if User.objects.filter(email__iexact=email, is_active=True).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return email

    def validate_password(self, value):
        validate_password(value)
        return value


class VerifyEmailCodeSerializer(serializers.Serializer):
    email = serializers.EmailField()
    code = serializers.CharField(min_length=6, max_length=6)

    def validate_email(self, value):
        return User.objects.normalize_email_address(value)

    def validate_code(self, value):
        normalized = value.strip()
        if not normalized.isdigit():
            raise serializers.ValidationError("Enter the 6-digit verification code.")
        return normalized


class ResendVerificationCodeSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        return User.objects.normalize_email_address(value)

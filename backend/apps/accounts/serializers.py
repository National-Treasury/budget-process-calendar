from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import User


class UserSerializer(serializers.ModelSerializer):
    assigned_process_owner_name = serializers.CharField(source="assigned_process_owner.name", read_only=True)
    assigned_process_type_names = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "role",
            "assigned_process_owner",
            "assigned_process_owner_name",
            "assigned_process_types",
            "assigned_process_type_names",
            "created_at",
        ]

    def get_assigned_process_type_names(self, obj):
        return [process_type.name for process_type in obj.assigned_process_types.all()]


class UserCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["email", "first_name", "last_name", "role", "assigned_process_owner", "assigned_process_types"]
        extra_kwargs = {"assigned_process_types": {"required": False}}

    def create(self, validated_data):
        assigned_process_types = validated_data.pop("assigned_process_types", [])
        user = User.objects.create_user(
            email=validated_data["email"],
            password=None,
            first_name=validated_data.get("first_name", ""),
            last_name=validated_data.get("last_name", ""),
            role=validated_data.get("role", "VIEWER"),
            assigned_process_owner=validated_data.get("assigned_process_owner"),
            is_active=True,
        )
        user.assigned_process_types.set(assigned_process_types)
        return user


class UserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["email", "first_name", "last_name", "role", "assigned_process_owner", "assigned_process_types"]
        extra_kwargs = {"assigned_process_types": {"required": False}}


class LoginSerializer(TokenObtainPairSerializer):
    username_field = User.EMAIL_FIELD

    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data
